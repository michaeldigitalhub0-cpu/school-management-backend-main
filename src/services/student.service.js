const bcrypt = require('bcryptjs');

const connectionPool = require('../config/database');
const { NotFoundError } = require('../middleware/errorHandler');
const { generateID } = require('../utils/idGenerator');
const { generateUserPassword } = require('../utils/passwordGenerator');
const { sendEmail, buildCredentialsEmail } = require('../utils/emailUtils');
const { insertUser, updateUser } = require('./user.service');

const STUDENT_SELECT = `
    SELECT
            stu.student_id,
            usr.fName, usr.lName, usr.mName,
            gu.fName AS g_fName, gu.lName AS g_lName, gu.mName AS g_mName,
            cd.domain_id, cg.group_id, ca.arm_id,
            stu.year_admitted,
            cd.domain_name AS class_domain,
            cg.group_name AS class_group,
            ca.arm_name AS class_arm,
            CONCAT_WS(' ', usr.lName, usr.fName, usr.mName) AS student_full_name,
            usr.email AS student_email,
            usr.phone AS student_phone,
            usr.gender AS student_gender,
            usr.dob AS student_dob,
            usr.contact_address AS student_home_address,
            stu.guardian_id,
            CONCAT_WS(' ', gu.lName, gu.fName, gu.mName) AS guardian_full_name,
            gu.gender AS guardian_gender,
            gu.dob AS guardian_dob,
            gu.email AS guardian_email,
            gu.phone AS guardian_phone,
            gu.contact_address AS guardian_home_address,
            sg.relationship AS guardian_relationship,
            sg.alt_contact AS guardian_alt_contact
        FROM user usr
        JOIN school_student stu
            ON stu.student_id = usr.user_id
        LEFT JOIN school_guardian sg
            ON sg.guardian_id = stu.guardian_id
        LEFT JOIN user gu
            ON gu.user_id = sg.guardian_id
        JOIN student_class sc
            ON sc.student_id = usr.user_id
        JOIN class_arm ca
            ON sc.arm_id = ca.arm_id
        JOIN class_group cg
            ON ca.group_id = cg.group_id
        JOIN class_domain cd
            ON cg.domain_id = cd.domain_id
`;

exports.createStudent = async (payload) => {

    const { student_data, guardian_data } = payload;
    const connection = await connectionPool.getConnection();

    try {
        await connection.beginTransaction();

        const class_data = await getClassData(
            connection,
            student_data.class_domain,
            student_data.class_group,
            student_data.class_arm
        );

        if (class_data.length === 0) {
            throw new NotFoundError('Class not found');
        }

        const student_id = await generateID('student', connection);
        const guardian_id = await generateID('guardian', connection);

        const currentYear = new Date().getFullYear();

        const [student_password, guardian_password] = [generateUserPassword(), generateUserPassword()];
        const [student_password_hash, guardian_password_hash] = [
            await bcrypt.hash(student_password, 12),
            await bcrypt.hash(guardian_password, 12)
        ];

        await insertUser(connection, {
            ...student_data,
            user_id: student_id,
            role: 'student',
            password_hash: student_password_hash
        });

        await insertUser(connection, {
            ...guardian_data,
            user_id: guardian_id,
            role: 'guardian',
            password_hash: guardian_password_hash
        });

        await connection.execute(
            'INSERT INTO school_guardian (guardian_id, alt_contact, relationship) VALUES (?, ?, ?)',
            [guardian_id, guardian_data.alt_contact || null, guardian_data.relationship]
        );

        await connection.execute(
            'INSERT INTO school_student (student_id, year_admitted, guardian_id) VALUES (?, ?, ?)',
            [student_id, currentYear, guardian_id]
        );

        await connection.execute(
            'INSERT INTO student_class (student_id, arm_id) VALUES (?, ?)',
            [student_id, class_data[0].arm_id]
        );

        await connection.commit();

        sendEmail(student_data.email, buildCredentialsEmail({
            intro: 'Congratulations on your admission.',
            id: student_id,
            password: student_password,
            role: 'Student',
            note: `You are placed in ${class_data[0].domain_name} - ${class_data[0].group_name} ${class_data[0].arm_name}`
        }));

        sendEmail(guardian_data.email, buildCredentialsEmail({
            intro: 'Congratulations on your ward\'s admission.',
            id: guardian_id,
            password: guardian_password,
            role: 'Guardian'
        }));

        return { student_id, student_password, guardian_id, guardian_password };

    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
};

exports.getAll = async () => {

    const [rows] = await connectionPool.execute(`
        ${STUDENT_SELECT}
        WHERE usr.user_role = 'student'
        ORDER BY usr.user_id
    `);

    return rows.map(({
        guardian_full_name, guardian_gender, guardian_dob,
        guardian_email, guardian_phone, guardian_relationship,
        guardian_home_address, guardian_alt_contact,
        ...student_data
    }) => ({
        student_data,
        guardian_data: student_data.guardian_id
            ? {
                guardian_full_name,
                guardian_gender,
                guardian_dob,
                guardian_email,
                guardian_phone,
                guardian_relationship,
                guardian_home_address,
                guardian_alt_contact
            }
            : null
    }));
};

exports.getStudent = async (student_id) => {

    const [rows] = await connectionPool.execute(`
        ${STUDENT_SELECT}
        WHERE usr.user_id = ? 
        ORDER BY usr.user_id
    `, [student_id]);

    const data = rows.map(({
        guardian_full_name, guardian_gender, guardian_dob,
        guardian_email, guardian_phone, guardian_relationship,
        guardian_home_address, guardian_alt_contact,
        ...student_data
    }) => ({
        student_data,
        guardian_data: student_data.guardian_id
            ? {
                guardian_full_name,
                guardian_gender,
                guardian_dob,
                guardian_email,
                guardian_phone,
                guardian_relationship,
                guardian_home_address,
                guardian_alt_contact
            }
            : null
    }));

    const student = data[0].student_data;
    const guardian = data[0].guardian_data;

    const html = `
        
                <div>
        <h3>Student Details</h3>
        <ul>
            <li>
            <p>Full name: ${student.student_full_name} </p>
            </li>
            <li>
            <p>Date of birth: ${student.student_dob} </p>
            </li>
            <li>
            <p>Gender: ${student.student_gender} </p>
            </li>
            <li>
            <p>Class domain: ${student.class_domain} </p>
            </li>
            <li>
            <p>Class group: ${student.class_group} </p>
            </li>
            <li>
            <p>Class arm: ${student.class_arm} </p>
            </li>
            <li>
            <p>Contact address: ${student.student_home_address} </p>
            </li>
            <li>
            <p>Email address: ${student.student_email || '-'}</p>
            </li>
            <li>
            <p>Phone number: ${student.student_phone}</p>
            </li>
        </ul>
        <h3>Guardian Details</h3>
        <ul>
            <li>
            <p>Full name: ${guardian.guardian_full_name}</p>
            </li>
            <li>
            <p>Date of birth: ${guardian.guardian_dob}</p>
            </li>
            <li>
            <p>Gender: ${guardian.guardian_gender}</p>
            </li>
            <li>
            <p>Relationship: ${guardian.guardian_relationship}</p>
            </li>
            <li>
            <p>Contact address: ${guardian.guardian_home_address}</p>
            </li>
            <li>
            <p>Email address: ${guardian.guardian_email || '-'}</p>
            </li>
            <li>
            <p>Phone number: ${guardian.guardian_phone}</p>
            </li>
            <li>
            <p>Alternate contact: ${guardian.guardian_alt_contact || '-'}</p>
            </li>
        </ul>
        </div>
        </div>`

    return html
};

exports.getWard = async (guardian_id) => {

    const [data] = await connectionPool.execute(`
        ${STUDENT_SELECT} WHERE sg.guardian_id = ?
        ORDER BY usr.user_id
    `, [guardian_id])
    return data
}

exports.update = async (student_id, updates) => {

    const connection = await connectionPool.getConnection();
    try {
        await connection.beginTransaction();

        const { student_data, guardian_data } = updates;

        const [student] = await connection.execute(
            'SELECT guardian_id FROM school_student WHERE student_id = ?',
            [student_id]
        );
        if (student.length === 0) throw new NotFoundError('Student not found');

        const class_data = await getClassData(connection, student_data.class_domain, student_data.class_group, student_data.class_arm);
        if (class_data.length === 0) throw new NotFoundError('Class not found');

        await connection.execute(
            `UPDATE user
             SET fName = ?, lName = ?, mName = ?, gender = ?, phone = ?, email = ?, dob = ?, contact_address = ?
        WHERE user_id = ? `,
            [
                student_data.fName,
                student_data.lName,
                student_data.mName || null,
                student_data.gender,
                student_data.phone,
                student_data.email || null,
                student_data.dob,
                student_data.address,
                student_id
            ]
        );

        const guardian_id = student[0].guardian_id;

        if (guardian_id) {
            await connection.execute(
                `UPDATE user
                 SET fName = ?, lName = ?, mName = ?, gender = ?, phone = ?, email = ?, dob = ?, contact_address = ?
        WHERE user_id = ? `,
                [
                    guardian_data.fName,
                    guardian_data.lName,
                    guardian_data.mName || null,
                    guardian_data.gender,
                    guardian_data.phone,
                    guardian_data.email || null,
                    guardian_data.dob,
                    guardian_data.address,
                    guardian_id
                ]
            );

            await connection.execute(
                `UPDATE school_guardian
                 SET alt_contact = ?, relationship = ?
        WHERE guardian_id = ? `,
                [guardian_data.alt_contact || null, guardian_data.relationship, guardian_id]
            );
        }

        await connection.execute(
            `UPDATE student_class SET arm_id = ? WHERE student_id = ? `,
            [class_data[0].arm_id, student_id]
        );

        await connection.commit();
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
};

exports.remove = async (student_id) => {

    const connection = await connectionPool.getConnection();

    try {
        await connection.beginTransaction();

        const [student] = await connection.execute(
            'SELECT guardian_id FROM school_student WHERE student_id = ?',
            [student_id]
        );
        if (student.length === 0) throw new NotFoundError('Student not found');

        await connection.execute('DELETE FROM user WHERE user_id = ?', [student_id]);

        if (student[0].guardian_id) {
            await connection.execute(
                `DELETE FROM user
                 WHERE user_id = ?
        AND NOT EXISTS(SELECT 1 FROM school_student WHERE guardian_id = ?)`,
                [student[0].guardian_id, student[0].guardian_id]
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

const getClassData = async (connection, class_domain, class_group, class_arm) => {
    const [class_data] = await connection.execute(
        `SELECT cd.domain_name, cg.group_name, ca.arm_name, ca.arm_id
         FROM class_arm ca
         JOIN class_group cg ON cg.group_id = ca.group_id
         JOIN class_domain cd ON cd.domain_id = cg.domain_id
         WHERE ca.arm_id = ? AND cg.group_id = ? AND cd.domain_id = ? `,
        [class_arm, class_group, class_domain]
    );

    return class_data;
};
