const connectionPool = require('../config/database');
const { NotFoundError, ErrorHandler, ValidationErrorHandler } = require('../middleware/errorHandler');
const { generateID } = require('../utils/idGenerator');
const { sendEmail, buildCredentialsEmail } = require('../utils/emailUtils');
const { createStaffAccount, updateStaffAccount, deleteStaffAccount } = require('./staff.service');

const createTeacher = async (teacherData) => {
    const { email, class_domain, class_group, class_arm, subject_id } = teacherData;

    const connection = await connectionPool.getConnection();

    try {
        await connection.beginTransaction();

        const classData = await getClassData(connection, class_domain, class_group, class_arm);

        if (classData.length === 0) throw new NotFoundError('Class not found');
        if (classData[0].form_teacher) throw new ErrorHandler('Class already has a form teacher', 409);

        await checkSubject(connection, subject_id, class_group);

        const { staff_id, password } = await createStaffAccount(connection, teacherData, 'teacher');

        await connection.execute(
            `UPDATE class_arm SET form_teacher = ? WHERE arm_id = ?`,
            [staff_id, class_arm]
        );

        await insertAssignment(connection, class_group, subject_id, staff_id);

        await connection.commit();

        if (email) {
            sendEmail(email, buildCredentialsEmail({
                intro: 'Congratulations, your teacher account has been created.',
                id: staff_id,
                password,
                role: 'Teacher',
                note: `You will take care of ${classData[0].domain_name} - ${classData[0].group_name} ${classData[0].arm_name}`
            }));
        }

        return { staff_id, password };

    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
};

const teacherQuery = (where = '') => `
    SELECT
        usr.user_id AS staff_id,
        usr.fName, usr.lName, usr.mName, usr.gender,
        usr.email, usr.phone, usr.dob, usr.contact_address,
        cd.domain_id, cg.group_id, ca.arm_id, sub.subject_id,
        st.salary, st.date_joined,
        sub.subject_name,
        cd.domain_name, cg.group_name, ca.arm_name
    FROM user usr
    JOIN school_teacher sc ON sc.staff_id = usr.user_id
    JOIN school_staff st ON st.staff_id = sc.staff_id
    LEFT JOIN class_arm ca ON ca.form_teacher = sc.staff_id
    LEFT JOIN class_group cg ON ca.group_id = cg.group_id
    LEFT JOIN class_domain cd ON cd.domain_id = cg.domain_id
    LEFT JOIN subject_assignment sa ON sa.teacher_id = sc.staff_id
    LEFT JOIN subject sub ON sub.subject_id = sa.subject_id
    WHERE usr.user_role = 'teacher' ${where}
    ORDER BY sc.staff_id
`;

const getAllTeachers = async () => {
    const [data] = await connectionPool.execute(teacherQuery());

    return data;
};

const getTeacherByID = async (id) => {
    if (!id) throw new ValidationErrorHandler('teacher id is required', 400);

    const [data] = await connectionPool.execute(teacherQuery('AND usr.user_id = ?'), [id]);

    if (data.length === 0) throw new NotFoundError('Teacher not found');

    return data
};

const updateTeacher = async (id, update) => {
    if (!id) throw new ValidationErrorHandler('teacher id is required', 400);

    const { class_domain, class_group, class_arm, subject_id } = update;

    const connection = await connectionPool.getConnection();

    try {
        await connection.beginTransaction();

        const classData = await getClassData(connection, class_domain, class_group, class_arm);
        if (classData.length === 0) throw new NotFoundError('Class not found');
        if (classData[0].form_teacher && classData[0].form_teacher !== id) {
            throw new ErrorHandler('Class already has a form teacher', 409);
        }

        await checkSubject(connection, subject_id, class_group);

        await updateStaffAccount(connection, id, update, 'teacher');

        // a teacher is form teacher of one arm only, so release the old one first
        await connection.execute(`UPDATE class_arm SET form_teacher = NULL WHERE form_teacher = ?`, [id]);
        await connection.execute(`UPDATE class_arm SET form_teacher = ? WHERE arm_id = ?`, [id, class_arm]);

        const [assignment] = await connection.execute(
            `SELECT assignment_id FROM subject_assignment WHERE teacher_id = ? AND group_id = ?`,
            [id, class_group]
        );

        if (assignment.length === 0) {
            await insertAssignment(connection, class_group, subject_id, id);
        } else {
            await connection.execute(
                `UPDATE subject_assignment SET subject_id = ? WHERE teacher_id = ? AND group_id = ?`,
                [subject_id, id, class_group]
            );
        }

        await connection.commit();
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
};

const removeTeacher = async (id) => {
    if (!id) throw new ValidationErrorHandler('teacher id is required', 400);

    const connection = await connectionPool.getConnection();
    try {
        await connection.beginTransaction();

        // Detach instead of deleting the assignments: deleting them would also
        // wipe the grades recorded under them (ON DELETE CASCADE)
        await connection.execute(`UPDATE class_arm SET form_teacher = NULL WHERE form_teacher = ?`, [id]);
        await connection.execute(`UPDATE timetable_slot SET teacher_id = NULL WHERE teacher_id = ?`, [id]);
        await connection.execute(`UPDATE subject_assignment SET teacher_id = NULL WHERE teacher_id = ?`, [id]);

        await deleteStaffAccount(connection, id, 'teacher');

        await connection.commit();

    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
};

const getClassData = async (connection, class_domain, class_group, class_arm) => {
    const [class_data] = await connection.execute(
        `SELECT cd.domain_name, cg.group_name, ca.arm_name, ca.arm_id, ca.form_teacher
         FROM class_arm ca
         JOIN class_group cg ON cg.group_id = ca.group_id
         JOIN class_domain cd ON cd.domain_id = cg.domain_id
         WHERE ca.arm_id = ? AND cg.group_id = ? AND cd.domain_id = ?`,
        [class_arm, class_group, class_domain]
    );

    return class_data;
};

const checkSubject = async (connection, subject_id, group_id) => {
    const [subject] = await connection.execute(
        `SELECT subject_id FROM subject WHERE subject_id = ? AND group_id = ?`,
        [subject_id, group_id]
    );

    if (subject.length === 0) throw new NotFoundError('Subject not found in this class group');
};

const insertAssignment = async (connection, group_id, subject_id, teacher_id) => {
    const assignment_id = await generateID('subject_assignment', connection);

    await connection.execute(
        `INSERT INTO subject_assignment (assignment_id, group_id, subject_id, teacher_id) VALUES (?, ?, ?, ?)`,
        [assignment_id, group_id, subject_id, teacher_id]
    );
};

module.exports = {
    createTeacher, getAllTeachers, getTeacherByID, updateTeacher, removeTeacher
};
