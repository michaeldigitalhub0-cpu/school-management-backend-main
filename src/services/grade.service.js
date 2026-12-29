
const connectionPool = require('../config/database');
const { NotFoundError, ErrorHandler } = require('../middleware/errorHandler');
const { generateID } = require('../utils/idGenerator');
const { getCurrentSession } = require('../utils/dateUtils');

// Only the teacher assigned to the subject may record or change its grades
const saveStudentGrade = async (teacher_id, grade) => {

    const { student_id, subject_id, term, firstCA, secondCA, exam } = grade;
    const connection = await connectionPool.getConnection();

    try {
        await connection.beginTransaction();

        const grade_id = await generateID('grade', connection)
        const school_session = getCurrentSession();

        // Math taught in jss1 is different from the one taught in another class_group, so each has its own assignment
        const [subject] = await connection.execute(`
            SELECT assignment_id FROM subject_assignment
            WHERE subject_id = ? AND teacher_id = ?
        `, [subject_id, teacher_id]);

        if (subject.length === 0) throw new ErrorHandler('You are not the teacher assigned to this subject', 403);

        await connection.execute(`
            INSERT INTO student_grade
            (grade_id, student_id, assignment_id, school_session, term, firstCA, secondCA, exam)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `, [grade_id, student_id, subject[0].assignment_id, school_session, term, firstCA ?? 0, secondCA ?? 0, exam ?? 0]
        );

        await connection.commit();

    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

const GRADE_SELECT = `
    SELECT
        sg.grade_id,
        sg.student_id,
        usr.fName, usr.lName, COALESCE (usr.mName, '') AS mName,
        s.subject_name, sg.term,
        sg.school_session, sg.firstCA,
        sg.secondCA, sg.exam, sg.total
    FROM student_grade sg
    JOIN subject_assignment sa
        ON sg.assignment_id = sa.assignment_id
    JOIN subject s
        ON s.subject_id = sa.subject_id
    JOIN user usr
        ON usr.user_id = sg.student_id
`;

const getGrades = async (user_id, user_role) => {

    if (user_role === 'admin') {

        const [data] = await connectionPool.execute(`${GRADE_SELECT} ORDER BY sg.student_id`);

        return data;
    }

    if (user_role === 'teacher') {

        const [class_arm] = await connectionPool.execute(`
            SELECT arm_id FROM
            class_arm WHERE form_teacher = ?
        `, [user_id]);

        if (class_arm.length === 0) return [];

        const [data] = await connectionPool.execute(`
            ${GRADE_SELECT}
            JOIN student_class sc
                ON sc.student_id = usr.user_id
            WHERE sc.arm_id = ?
            ORDER BY sg.student_id
        `, [class_arm[0].arm_id]);

        return data;
    }

    if (user_role === 'student') {

        const [data] = await connectionPool.execute(`
            ${GRADE_SELECT}
            WHERE sg.student_id = ?
            ORDER BY sg.school_session, sg.term
        `, [user_id]);

        return data;
    }

    if (user_role === 'guardian') {

        const [data] = await connectionPool.execute(`
            ${GRADE_SELECT}
            JOIN school_student ss
                ON ss.student_id = sg.student_id
            WHERE ss.guardian_id = ?
            ORDER BY sg.school_session, sg.term
        `, [user_id]);

        return data;
    }

    throw new ErrorHandler('Invalid user role', 400);
}

const updateGrade = async (id, teacher_id, update) => {

    const { firstCA, secondCA, exam } = update;
    const connection = await connectionPool.getConnection();

    try {

        await connection.beginTransaction();

        const [exist] = await connection.execute(`
            SELECT sg.grade_id
            FROM student_grade sg
            JOIN subject_assignment sa ON sa.assignment_id = sg.assignment_id
            WHERE sg.grade_id = ? AND sa.teacher_id = ?
        `, [id, teacher_id]);
        if (exist.length === 0) throw new NotFoundError('Record doesn\'t exist');

        // scores left out keep their current value
        await connection.execute(`
            UPDATE student_grade
            SET
                firstCA = COALESCE(?, firstCA),
                secondCA = COALESCE(?, secondCA),
                exam = COALESCE(?, exam)
            WHERE grade_id = ?
        `, [firstCA ?? null, secondCA ?? null, exam ?? null, id]
        );
        await connection.commit();

    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

const removeGrade = async (id, teacher_id) => {

    const [exist] = await connectionPool.execute(`
        SELECT sg.grade_id
        FROM student_grade sg
        JOIN subject_assignment sa ON sa.assignment_id = sg.assignment_id
        WHERE sg.grade_id = ? AND sa.teacher_id = ?
    `, [id, teacher_id]);
    if (exist.length === 0) throw new NotFoundError('Record doesn\'t exist');

    await connectionPool.execute('DELETE FROM student_grade WHERE grade_id = ?', [id]);
}

module.exports = { saveStudentGrade, getGrades, updateGrade, removeGrade };
