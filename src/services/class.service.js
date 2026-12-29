
const connectionPool = require('../config/database');
const { NotFoundError, ErrorHandler, ValidationErrorHandler } = require('../middleware/errorHandler');
const { generateID } = require('../utils/idGenerator');

const createClass = async (classData) => {

    const {
        domain_name,
        group_name,
        arm_name,
        form_teacher
    } = classData;

    const connection = await connectionPool.getConnection();

    try {
        await connection.beginTransaction();

        // domain: reuse it if it exists, otherwise create it
        const [domains] = await connection.execute(
            `SELECT domain_id FROM class_domain WHERE domain_name = ?`, [domain_name]
        );

        let domain_id = domains.length > 0 ? domains[0].domain_id : null;

        if (!domain_id) {
            domain_id = await generateID('class_domain', connection);

            await connection.execute(
                `INSERT INTO class_domain (domain_id, domain_name) VALUES (?, ?)`,
                [domain_id, domain_name]
            );
        }

        // group: reuse it if it exists, otherwise create it
        const [groups] = await connection.execute(
            `SELECT group_id FROM class_group WHERE domain_id = ? AND group_name = ?`, [domain_id, group_name]
        );

        let group_id = groups.length > 0 ? groups[0].group_id : null;

        if (!group_id) {
            group_id = await generateID('class_group', connection);

            await connection.execute(
                `INSERT INTO class_group (group_id, domain_id, group_name) VALUES (?, ?, ?)`,
                [group_id, domain_id, group_name]
            );
        }

        // arm: must be new
        const [arms] = await connection.execute(
            `SELECT arm_id FROM class_arm WHERE group_id = ? AND arm_name = ?`, [group_id, arm_name]
        );

        if (arms.length > 0) throw new ErrorHandler('Class arm already exists', 409);

        const arm_id = await generateID('class_arm', connection);

        await connection.execute(
            `INSERT INTO class_arm (arm_id, group_id, arm_name, form_teacher) VALUES (?, ?, ?, ?)`,
            [arm_id, group_id, arm_name, form_teacher || null]
        );

        await connection.commit();

        return classData;

    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
};

const getAll = async () => {

    const [classes] = await connectionPool.execute(
        `
            SELECT
                cd.domain_id,
                cd.domain_name,
                (
                    SELECT CONCAT_WS(' ', pr.lName, pr.fName, pr.mName)
                    FROM user pr
                    WHERE pr.user_id = cd.principal_id
                ) AS principal,
                cg.group_id,
                cg.group_name,
                ca.arm_id,
                ca.arm_name,
                ca.form_teacher,
                usr.fName AS teacher_fName,
                usr.lName AS teacher_lName,
                usr.mName AS teacher_mName
            FROM class_domain cd
            JOIN class_group cg
                ON cg.domain_id = cd.domain_id
            JOIN class_arm ca
                ON ca.group_id = cg.group_id
            LEFT JOIN user usr
                ON usr.user_id = ca.form_teacher
            ORDER BY cg.group_name
        `
    );

    return classes;
};

const getStudents = async (arm_id) => {

    if (!arm_id) throw new ValidationErrorHandler('ID not provided', 400)
    const [data] = await connectionPool.execute(`
        SELECT
            sc.student_id,
            usr.fName AS student_fName,
            usr.lName AS student_lName,
            usr.mName AS student_mName
        FROM student_class sc
        JOIN user usr
            ON usr.user_id = sc.student_id
        WHERE sc.arm_id = ?`, [arm_id]);

    return data;
}

const getFormTeacherClass = async (teacher_id) => {

    const [data] = await connectionPool.execute(
        `
            SELECT
                cd.domain_id,
                cd.domain_name,
                cg.group_id,
                cg.group_name,
                ca.arm_id,
                ca.arm_name,
                ca.form_teacher
            FROM class_domain cd
            JOIN class_group cg
                ON cg.domain_id = cd.domain_id
            JOIN class_arm ca
                ON ca.group_id = cg.group_id
            WHERE ca.form_teacher = ?
        `, [teacher_id]
    );

    if (data.length === 0) throw new NotFoundError('Class not found');

    return data[0];
}

const getWardClassDetails = async (guardian_id, student_id) => {

    const [classDetails] = await connectionPool.execute(`
        
        SELECT
            CONCAT_WS(' ', usr.lName, usr.fName, usr.mName) AS form_teacher,
            usr.email,
            usr.phone,
            sc.arm_id
        FROM school_student ss
        JOIN student_class sc
            ON sc.student_id = ss.student_id
        LEFT JOIN class_arm ca
            ON ca.arm_id = sc.arm_id
        JOIN user usr
            ON usr.user_id = ca.form_teacher
        WHERE ss.guardian_id = ? AND ss.student_id = ?
    `, [guardian_id, student_id]);

    if (classDetails.length === 0) return null;

    const [totalStudents] = await connectionPool.execute(
        'SELECT COUNT(student_id) AS total_students FROM student_class WHERE arm_id = ?',
        [classDetails[0].arm_id]
    )

    classDetails[0].total_students = totalStudents[0].total_students;

    return classDetails[0];
}

const updateClassArm = async (domain_name, group_name, arm_name, form_teacher) => {

    const classData = await getExistingArm(domain_name, group_name, arm_name);
    if (classData.length === 0) throw new NotFoundError('Class not found');

    const connection = await connectionPool.getConnection();

    try {

        await connection.beginTransaction();

        await connection.execute(
            `
                UPDATE class_arm SET form_teacher = ? WHERE arm_id = ?
            `, [form_teacher || null, classData[0].arm_id]
        );

        await connection.commit();

    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
};

const removeById = async (table, column, label, id) => {

    if (!id) throw new ValidationErrorHandler('Id is required', 400);

    const connection = await connectionPool.getConnection();
    try {
        await connection.beginTransaction();
        const [data] = await connection.execute(
            `SELECT ${column} FROM ${table} WHERE ${column} = ?`, [id]
        );
        if (data.length === 0) throw new NotFoundError(`${label} not found`);
        await connection.execute(`DELETE FROM ${table} WHERE ${column} = ?`, [id]);
        await connection.commit();
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
};

const removeDomain = (id) => removeById('class_domain', 'domain_id', 'Class domain', id);

const removeGroup = (id) => removeById('class_group', 'group_id', 'Class group', id);

const removeArm = (id) => removeById('class_arm', 'arm_id', 'Class arm', id);

const getExistingArm = async (class_domain, class_group, class_arm) => {

    const [data] = await connectionPool.execute(
        `
            SELECT
                cd.domain_name,
                cd.domain_id,
                cg.group_id,
                cg.group_name,
                ca.arm_id,
                ca.arm_name,
                ca.form_teacher
            FROM class_domain cd
            JOIN class_group cg
            ON cg.domain_id = cd.domain_id
            JOIN class_arm ca
            ON ca.group_id = cg.group_id
            WHERE domain_name = ?
            AND group_name = ?
            AND arm_name = ?
        `, [class_domain, class_group, class_arm]
    );

    return data;
}

module.exports = {
    createClass,
    getAll,
    getFormTeacherClass,
    getStudents,
    getWardClassDetails,
    updateClassArm,
    removeDomain,
    removeGroup,
    removeArm
}
