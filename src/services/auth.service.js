
const bcrypt = require('bcryptjs');
const connectionPool = require('../config/database');

const { getUserLoginData } = require('./user.service');
const { ValidationErrorHandler } = require('../middleware/errorHandler');

// Checks the credentials and returns the data that goes into the tokens.
// Unknown user, wrong password and wrong role all give the same message so
// the response never reveals which user ids exist.
const verifyLogin = async (user_id, password, expectedRole) => {

    const user = (await getUserLoginData(user_id))[0];

    const passwordValid = user ? await bcrypt.compare(password, user.password_hash) : false;

    // a principal is a teacher who is also in school_principal
    if (passwordValid && expectedRole === 'principal') {
        const [rows] = await connectionPool.execute('SELECT staff_id FROM school_principal WHERE staff_id = ?', [user_id]);
        if (rows.length > 0) user.user_role = 'principal';
    }

    if (!passwordValid || (expectedRole && user.user_role !== expectedRole)) {
        throw new ValidationErrorHandler('Invalid credentials', 401);
    }

    return { user_id: user.user_id, user_role: user.user_role };
};

module.exports = { verifyLogin };
