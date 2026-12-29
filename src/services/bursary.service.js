const connectionPool = require('../config/database');
const { sendEmail, buildCredentialsEmail } = require('../utils/emailUtils');
const {
    createStaffAccount,
    updateStaffAccount,
    deleteStaffAccount,
    getAllStaff,
    getStaffByID
} = require('./staff.service');

const createBursary = async (payload) => {

    const connection = await connectionPool.getConnection();

    try {
        await connection.beginTransaction();

        const { staff_id, password } = await createStaffAccount(connection, payload, 'bursary');

        await connection.commit();

        sendEmail(payload.email, buildCredentialsEmail({
            intro: 'Congratulations, your bursary account has been created.',
            id: staff_id,
            password,
            role: 'Bursary'
        }));

        return { staff_id, password };

    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

const getAll = async () => getAllStaff('bursary');

const getByID = async (staff_id) => getStaffByID(staff_id, 'bursary');

const updateData = async (staff_id, payload) => {

    const connection = await connectionPool.getConnection();

    try {
        await connection.beginTransaction();
        await updateStaffAccount(connection, staff_id, payload, 'bursary');
        await connection.commit();

    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

const deleteData = async (staff_id) => {

    await deleteStaffAccount(connectionPool, staff_id, 'bursary');
}

module.exports = { createBursary, getAll, getByID, updateData, deleteData };
