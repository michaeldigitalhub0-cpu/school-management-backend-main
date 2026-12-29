
const connectionPool = require('../config/database');
const bcrypt = require('bcryptjs');
const { NotFoundError, ValidationErrorHandler } = require('../middleware/errorHandler');

const getUser = async (user_id) => {

    const [data] = await connectionPool.execute(`

        SELECT
            user_id,
            fName,
            lName,
            mName,
            CONCAT_WS(' ', fName, lName, mName) AS full_name,
            user_role,
            phone,
            email
        FROM user
        WHERE user_id = ?
    `, [user_id]);

    return data;
}

const getUserLoginData = async (user_id) => {

    const [data] = await connectionPool.execute(`

        SELECT
            user_id,
            user_role,
            password_hash
        FROM user
        WHERE user_id = ?
    `, [user_id]);

    return data;
}

// Named columns on purpose: a positional INSERT breaks as soon as the table changes
const insertUser = async (connection, user) => {

    const { user_id, fName, lName, mName, dob, gender, email, phone, address, role, password_hash } = user;

    await connection.execute(`
        INSERT INTO user
        (user_id, fName, lName, mName, dob, gender, email, phone, contact_address, user_role, password_hash)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [user_id, fName, lName, mName || null, dob, gender, email || null, phone, address, role, password_hash]);
}

const updateUser = async (user_id, payload) => {

    const { phone, email, currentPassword, newPassword } = payload;

    const fields = [];
    const parameters = [];

    if (phone) {
        fields.push('phone = ?');
        parameters.push(phone);
    }

    if (email) {
        fields.push('email = ?');
        parameters.push(email);
    }

    if (newPassword) {

        const [user] = await connectionPool.execute('SELECT password_hash FROM user WHERE user_id = ?', [user_id]);

        if (user.length === 0) throw new NotFoundError('User not found');

        const passwordValid = await bcrypt.compare(currentPassword, user[0].password_hash);
        if (!passwordValid) throw new ValidationErrorHandler('Current password is incorrect', 400);

        fields.push('password_hash = ?');
        parameters.push(await bcrypt.hash(newPassword, 12));
    }

    if (fields.length === 0) throw new ValidationErrorHandler('Nothing to update', 400);

    parameters.push(user_id);

    await connectionPool.execute(`

        UPDATE user
        SET ${fields.join(', ')}
        WHERE user_id = ?
    `, parameters);
}

module.exports = {
    getUser,
    getUserLoginData,
    insertUser,
    updateUser
}
