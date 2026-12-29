// File: announcement.service.js - announcement logic and database queries


const connectionPool = require('../config/database');
const { NotFoundError, ValidationErrorHandler } = require('../middleware/errorHandler');
const { getCurrentDay } = require('../utils/dateUtils');
const { generateID } = require('../utils/idGenerator');

// LIMIT cannot be sent as a prepared-statement parameter, so it is checked and written into the query
const safeLimit = (limit) => {
    return Number.isInteger(limit) && limit > 0 ? Math.min(limit, 100) : 20;
};

const ANNOUNCEMENT_SELECT = `
    SELECT
        ann.announcement_id,
        ann.title,
        ann.body,
        ann.audience,
        CONCAT_WS(' ', usr.lName, usr.fName, usr.mName) AS posted_by,
        usr.user_role,
        ann.posted_by AS author_id,
        ann.date_posted
    FROM announcement ann
    JOIN user usr
        ON usr.user_id = ann.posted_by
`;

const createAnouncement = async (user_id, announcement) => {

    const { title, body } = announcement;
    const audience = announcement.audience || 'students';
    const connection = await connectionPool.getConnection();

    try {

        await connection.beginTransaction();
        const announcement_id = await generateID('announcement', connection);

        await connection.execute(`
                INSERT INTO announcement
                (announcement_id, title, body, audience, posted_by, date_posted)
                VALUES (?, ?, ?, ?, ?, ?)
            `, [announcement_id, title, body, audience, user_id, getCurrentDay()]
        );

        await connection.commit();

    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

const getAnnouncementAdmin = async (limit) => {

    const [data] = await connectionPool.execute(`
        ${ANNOUNCEMENT_SELECT}
        ORDER BY ann.date_posted DESC, ann.announcement_id DESC
        LIMIT ${safeLimit(limit)}
    `);

    return data;
}

const getAnnouncementTeacher = async (teacher_id, limit) => {

    const [data] = await connectionPool.execute(`
        ${ANNOUNCEMENT_SELECT}
        WHERE ann.audience IN ('teachers', 'staff', 'all') OR ann.posted_by = ?
        ORDER BY ann.date_posted DESC, ann.announcement_id DESC
        LIMIT ${safeLimit(limit)}
    `, [teacher_id]);

    return data;
}

const getAnnouncementStudent = async (student_id, limit) => {   // only for the particular class (posted by the form teacher)

    const [form_teacher] = await connectionPool.execute(`
        SELECT
            ca.form_teacher
        FROM class_arm ca
        JOIN student_class sc
            ON ca.arm_id = sc.arm_id
        WHERE sc.student_id = ?
    `, [student_id]);

    if (!form_teacher[0]) throw new NotFoundError('You have not been placed in a class yet');

    const [data] = await connectionPool.execute(`
        ${ANNOUNCEMENT_SELECT}
        WHERE (ann.audience = 'students' AND (ann.posted_by = ? OR usr.user_role IN ('admin', 'bursary'))) OR ann.audience = 'all'
        ORDER BY ann.date_posted DESC, ann.announcement_id DESC
        LIMIT ${safeLimit(limit)}
    `, [form_teacher[0].form_teacher]);

    return data;
}

const getAnnouncementGuardian = async (guardian_id, limit) => {

    const [form_teacher] = await connectionPool.execute(`
        SELECT
            ca.form_teacher
        FROM class_arm ca
        JOIN student_class sc
            ON ca.arm_id = sc.arm_id
        JOIN school_student ss
            ON ss.student_id = sc.student_id
        WHERE ss.guardian_id = ?
    `, [guardian_id]);

    if (!form_teacher[0]) throw new NotFoundError('Your ward has not been placed in a class yet');

    const [data] = await connectionPool.execute(`
        ${ANNOUNCEMENT_SELECT}
        WHERE ann.audience = 'guardians' OR ann.posted_by = ? OR ann.audience = 'all'
        ORDER BY ann.date_posted DESC, ann.announcement_id DESC
        LIMIT ${safeLimit(limit)}
    `, [form_teacher[0].form_teacher]);

    return data;
}

// admins can change any announcement, everyone else only their own
const updateAnnouncement = async (id, user_id, user_role, update) => {  // user id and role come from the token

    if (!id) throw new ValidationErrorHandler('Announcement ID not provided', 400);

    const { title, body } = update;
    const audience = update.audience || 'students';

    const ownerCheck = user_role === 'admin' ? '' : 'AND posted_by = ?';
    const parameters = [title, body, audience, getCurrentDay(), id];
    if (user_role !== 'admin') parameters.push(user_id);

    const [result] = await connectionPool.execute(`
        UPDATE announcement
        SET
            title = ?,
            body = ?,
            audience = ?,
            date_posted = ?
        WHERE announcement_id = ? ${ownerCheck}
    `, parameters);

    if (result.affectedRows === 0) throw new NotFoundError('Announcement not found');
}

const removeAnnouncement = async (id, user_id, user_role) => {

    if (!id) throw new ValidationErrorHandler('Announcement ID not provided', 400);

    const ownerCheck = user_role === 'admin' ? '' : 'AND posted_by = ?';
    const parameters = user_role === 'admin' ? [id] : [id, user_id];

    const [result] = await connectionPool.execute(`
        DELETE FROM announcement
        WHERE announcement_id = ? ${ownerCheck}
    `, parameters);

    if (result.affectedRows === 0) throw new NotFoundError('Announcement not found');
}

module.exports = {
    createAnouncement,
    getAnnouncementAdmin,
    getAnnouncementTeacher,
    getAnnouncementStudent,
    getAnnouncementGuardian,
    updateAnnouncement,
    removeAnnouncement
};