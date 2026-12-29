
const connectionPool = require('../../config/database');
const { NotFoundError } = require('../../middleware/errorHandler');
const { getCurrentDay } = require('../../utils/dateUtils');

const getAllStudents = async () => {

    const [data] = await connectionPool.execute(`
        SELECT
            stu.student_id,
            stu.year_admitted,
            cd.domain_name AS class_domain,
            cg.group_name AS class_group,
            ca.arm_name AS class_arm,
            usr.fName AS student_fName,
            usr.mName AS student_mName,
            usr.lName AS student_lName,
            usr.phone AS student_contact,
            gu.fName AS guardian_fName,
            gu.mName AS guardian_mName,
            gu.lName AS guardian_lName,
            gu.phone AS guardian_contact
        FROM user usr
        JOIN school_student stu
            ON stu.student_id = usr.user_id
        LEFT JOIN user gu
            ON gu.user_id = stu.guardian_id
        LEFT JOIN student_class sc
            ON sc.student_id = usr.user_id
        LEFT JOIN class_arm ca
            ON sc.arm_id = ca.arm_id
        LEFT JOIN class_group cg
            ON ca.group_id = cg.group_id
        LEFT JOIN class_domain cd
            ON cg.domain_id = cd.domain_id
        WHERE usr.user_role = 'student'
        ORDER BY usr.user_id
    `);

    return { students: data, student_total: data.length };
}

const getAllTeachers = async () => {

    const [data] = await connectionPool.execute(`
        SELECT COUNT(*) AS total FROM school_teacher
    `);

    return Number(data[0].total);
}

const getAllCLasses = async () => {

    const [data] = await connectionPool.execute(`
        SELECT COUNT(*) AS total FROM class_arm
    `);

    return Number(data[0].total);
}

const getCurrentAttendance = async () => {

    const today = getCurrentDay();

    const [records] = await connectionPool.execute(`
        SELECT
            ar.status
        FROM attendance att
        JOIN attendance_record ar
            ON ar.attendance_id = att.attendance_id
        WHERE att.date_taken = ?
    `, [today]);

    if (records.length === 0) throw new NotFoundError('Attendance has not been recorded for today');

    const present = records.filter(rec => rec.status === 'present').length;
    const absent = records.length - present;

    return {
        total_present: present,
        total_absent: absent,
        percentage_present: Math.round((present / records.length) * 100)
    };
}

const getRecentAnnouncement = async () => {

    const [data] = await connectionPool.execute(`
        SELECT
            *
        FROM announcement
        WHERE date_posted = ?
    `, [getCurrentDay()]);

    return data;
}

module.exports = { getAllStudents, getAllCLasses, getAllTeachers, getCurrentAttendance, getRecentAnnouncement }
