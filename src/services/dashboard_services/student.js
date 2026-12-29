
const connectionPool = require('../../config/database');
const { NotFoundError } = require('../../middleware/errorHandler');
const { getCurrentDay, getCurrentDayName } = require('../../utils/dateUtils');

const getMyDetailsStudent = async (student_id) => {
    const [data] = await connectionPool.execute(`
        SELECT
            stu.student_id,
            stu.year_admitted,
            cd.domain_name AS class_domain,
            cd.domain_id,
            cg.group_name AS class_group,
            cg.group_id,
            ca.arm_name AS class_arm,
            ca.arm_id,
            usr.fName AS student_fName,
            usr.mName AS student_mName,
            usr.lName AS student_lName,
            usr.phone AS student_contact,
            usr.gender,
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
        WHERE usr.user_id = ? AND usr.user_role = 'student'
    `, [student_id]);

    if (data.length === 0) throw new NotFoundError('Student not found');

    const [total] = await connectionPool.execute(
        `SELECT COUNT(*) AS class_total FROM student_class WHERE arm_id = ?`,
        [data[0].arm_id]
    );

    return { ...data[0], class_total: Number(total[0].class_total) };
};

const getCurrentAttendanceStudent = async (arm_id, student_id) => {

    const today = getCurrentDay();

    const [attendance] = await connectionPool.execute(`
        SELECT
            attendance_id
        FROM attendance
        WHERE class_arm = ?
        AND date_taken = ?
    `, [arm_id, today]);

    if (attendance.length === 0) throw new NotFoundError('Attendance has not been recorded for today');

    const [record] = await connectionPool.execute(`
        SELECT
            status
        FROM attendance_record
        WHERE attendance_id = ? AND student_id = ?
    `, [attendance[0].attendance_id, student_id]);

    if (record.length === 0) throw new NotFoundError('You were not marked in today\'s attendance');

    return { attendance_status: record[0].status };
}

const getOverallAttendance = async (arm_id, student_id) => {

    const [attendance] = await connectionPool.execute(`
        SELECT
            attendance_id
        FROM attendance
        WHERE class_arm = ?
    `, [arm_id]);

    if (attendance.length === 0) throw new NotFoundError('No attendance taken for your class yet');

    const [present] = await connectionPool.execute(`
        SELECT
            COUNT(*) AS total_present
        FROM attendance att
        JOIN attendance_record ar
            ON ar.attendance_id = att.attendance_id
        WHERE att.class_arm = ? AND ar.student_id = ? AND ar.status = 'present'
    `, [arm_id, student_id]);

    return { percentage_present: Math.round((Number(present[0].total_present) / attendance.length) * 100) }
}

const getTimeTableStudent = async (class_arm) => {

    const today = getCurrentDayName();

    const [data] = await connectionPool.execute(`
        SELECT
            ts.slot_id,
            ts.day_of_week,
            ts.time_allocated,
            COALESCE(sub.subject_name, 'Break') AS subject_name,
            usr.fName AS teacher_fName,
            usr.lName AS teacher_lName
        FROM timetable_slot ts
        LEFT JOIN subject_assignment sa ON sa.assignment_id = ts.assignment_id
        LEFT JOIN subject sub ON sub.subject_id = sa.subject_id
        LEFT JOIN user usr ON usr.user_id = ts.teacher_id
        WHERE ts.arm_id = ? AND ts.day_of_week = ?
        ORDER BY ts.time_allocated
    `, [class_arm, today]);

    return data;
}

module.exports = { getTimeTableStudent, getMyDetailsStudent, getCurrentAttendanceStudent, getOverallAttendance };
