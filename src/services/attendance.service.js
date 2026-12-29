// File: attendance.service.js - attendance logic and database queries


const connectionPool = require('../config/database');
const { NotFoundError, ValidationErrorHandler, ErrorHandler } = require('../middleware/errorHandler');
const { getCurrentDay } = require('../utils/dateUtils');
const { generateID } = require('../utils/idGenerator');

const ATTENDANCE_SELECT = `
    SELECT
        att.attendance_id,
        att.date_taken,
        att.form_teacher,
        att.class_arm,
        ca.arm_name,
        cg.group_name,
        cd.domain_name
    FROM attendance att
    LEFT JOIN class_arm ca
        ON ca.arm_id = att.class_arm
    LEFT JOIN class_group cg
        ON cg.group_id = ca.group_id
    LEFT JOIN class_domain cd
        ON cd.domain_id = cg.domain_id
`;

// teacher_id comes from the login token, not from the request body
const saveAttendance = async (teacher_id, record) => {

    const {
        class_domain,
        class_group,
        class_arm,
        attendance_record,
    } = record;

    const connection = await connectionPool.getConnection();

    try {

        await connection.beginTransaction();

        const attendance_id = await generateID('attendance', connection);
        const date_taken = getCurrentDay();
        const getArm = await getExistingArm(class_domain, class_group, class_arm);

        if (getArm.length === 0) throw new NotFoundError('Class not found');
        if (getArm[0].form_teacher !== teacher_id) throw new ValidationErrorHandler('You are not the form teacher of this class', 403);

        // every student in the request must belong to this class
        const [classStudents] = await connection.execute(
            'SELECT student_id FROM student_class WHERE arm_id = ?', [class_arm]
        );
        const allowed = new Set(classStudents.map(student => student.student_id));

        for (const entry of attendance_record) {
            if (!allowed.has(entry.student_id)) {
                throw new ValidationErrorHandler(`Student ${entry.student_id} is not in this class`, 400);
            }
        }

        await connection.execute(`
            INSERT INTO attendance (attendance_id, date_taken, form_teacher, class_arm)
            VALUES (?, ?, ?, ?)
        `, [attendance_id, date_taken, teacher_id, class_arm]
        );

        for (const entry of attendance_record) {
            await insertRecords(attendance_id, entry.student_id, entry.status, connection);
        }

        await connection.commit();

    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    };
}

const withRecords = async (attendance, student_id = null) => {

    const map = new Map();
    for (const att of attendance) {

        const student_record = await getRecord(att.attendance_id, student_id);
        map.set(att.attendance_id, { ...att, student_record });
    }

    return [...map.values()];
}

const getAll = async () => {
    const [attendance] = await connectionPool.execute(`${ATTENDANCE_SELECT} ORDER BY att.date_taken DESC`);

    if (attendance.length === 0) return [];

    return withRecords(attendance);
}

const getRecord = async (attendance_id, student_id = null) => {

    const [data] = await connectionPool.execute(`
        SELECT
            ar.student_id,
            ar.status,
            usr.fName,
            usr.lName,
            usr.mName
        FROM attendance_record ar
        LEFT JOIN user usr
            ON usr.user_id = ar.student_id
        WHERE ar.attendance_id = ?
    `, [attendance_id]);

    if (data.length === 0) throw new ErrorHandler('Attendance has not been taken yet for this class', 404);

    if (student_id) {
        return data.find(rec => rec.student_id === student_id);
    }
    return data;
}

const getClassAttendanceAdmin = async (class_arm) => {        //admin

    const [data] = await connectionPool.execute('SELECT arm_id FROM class_arm WHERE arm_id = ?', [class_arm]);

    if (data.length === 0) throw new NotFoundError('Class not found');

    const [attendance] = await connectionPool.execute(
        `${ATTENDANCE_SELECT} WHERE att.class_arm = ? ORDER BY att.date_taken DESC`, [class_arm]
    );

    if (attendance.length === 0) throw new ErrorHandler('No attendance record yet', 404);

    return withRecords(attendance);
}

const getClassAttendanceTeacher = async (form_teacher) => {

    const [attendance] = await connectionPool.execute(
        `${ATTENDANCE_SELECT} WHERE att.form_teacher = ? ORDER BY att.date_taken DESC`, [form_teacher]
    );

    if (attendance.length === 0) return [];

    return withRecords(attendance);
}

const getWardAttendance = async (guardian_id, student_id) => {

    const [attendance] = await connectionPool.execute(
        `
            ${ATTENDANCE_SELECT}
            JOIN student_class sc
                ON sc.arm_id = ca.arm_id
            JOIN school_student ss
                ON ss.student_id = sc.student_id
            WHERE ss.guardian_id = ? AND ss.student_id = ? ORDER BY att.date_taken DESC
        `, [guardian_id, student_id || null]
    );

    if (attendance.length === 0) return [];

    return withRecords(attendance, student_id);
}

const updateStudentAttendance = async (attendance_id, teacher_id, newRecord) => {         // for teacher

    const { attendance_record } = newRecord;

    const connection = await connectionPool.getConnection();

    try {

        await connection.beginTransaction();

        const [attendance] = await connection.execute(`
            SELECT attendance_id
            FROM attendance
            WHERE form_teacher = ? AND attendance_id = ?
        `, [teacher_id, attendance_id]);

        if (attendance.length === 0) throw new NotFoundError('No attendance recorded yet');

        for (const record of attendance_record) {

            await connection.execute(`
                UPDATE attendance_record
                SET status = ?
                WHERE attendance_id = ?
                AND student_id = ?
            `, [record.status, attendance_id, record.student_id]);
        }

        await connection.commit();

    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    };
}

const getStudentAttendanceStudent = async (student_id) => {

    const [student_class] = await connectionPool.execute(
        `SELECT arm_id FROM student_class WHERE student_id = ?`, [student_id]
    );

    if (!student_class[0]) throw new NotFoundError('No attendance taken yet');

    const [attendance] = await connectionPool.execute(`
        SELECT
            attendance_id,
            date_taken,
            form_teacher,
            class_arm
        FROM attendance
        WHERE class_arm = ?
        ORDER BY date_taken DESC
        `, [student_class[0].arm_id]);

    if (attendance.length === 0) return [];

    return withRecords(attendance, student_id);
}

// a teacher can only delete attendance they took themselves
const removeAttendance = async (attendance_id, teacher_id) => {

    if (!attendance_id) throw new ValidationErrorHandler('Attendance ID not provided', 400);

    const [result] = await connectionPool.execute(`
        DELETE FROM attendance WHERE attendance_id = ? AND form_teacher = ?
    `, [attendance_id, teacher_id]);

    if (result.affectedRows === 0) throw new NotFoundError('Attendance not found');
}

const insertRecords = async (attendance_id, student_id, status = 'absent', connection) => {

    await connection.execute(`
        INSERT INTO attendance_record (attendance_id, student_id, status)
        VALUES (?, ?, ?)
        `, [attendance_id, student_id, status]
    );
}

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
            WHERE cd.domain_id = ?
            AND cg.group_id = ?
            AND ca.arm_id = ?
        `, [class_domain, class_group, class_arm]
    );
    return data;
}

module.exports = {
    saveAttendance,
    getAll,
    getClassAttendanceAdmin,
    getClassAttendanceTeacher,
    getWardAttendance,
    updateStudentAttendance,
    getStudentAttendanceStudent,
    removeAttendance
};
