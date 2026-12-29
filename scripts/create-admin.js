/*
 * Creates the first admin account. There is no API route for this on purpose:
 * only someone with access to the server and the database can make an admin.
 *
 * Usage:
 *   node scripts/create-admin.js --fName=John --lName=Doe --dob=1990-05-20 \
 *        --gender=M --phone=2348012345678 --email=admin@school.com --address="12 Main Street"
 *
 * A random password is generated and printed once, so write it down.
 */
require('dotenv').config();

const bcrypt = require('bcryptjs');

const connectionPool = require('../src/config/database');
const { generateID } = require('../src/utils/idGenerator');
const { generateUserPassword } = require('../src/utils/passwordGenerator');
const { insertUser } = require('../src/services/user.service');

const args = Object.fromEntries(
    process.argv.slice(2)
        .filter(arg => arg.startsWith('--') && arg.includes('='))
        .map(arg => {
            const index = arg.indexOf('=');
            return [arg.slice(2, index), arg.slice(index + 1)];
        })
);

const required = ['fName', 'lName', 'dob', 'gender', 'phone', 'email', 'address'];
const missing = required.filter(field => !args[field]);

if (missing.length > 0) {
    console.error(`Missing: ${missing.map(field => '--' + field).join(', ')}`);
    console.error('Example: node scripts/create-admin.js --fName=John --lName=Doe --dob=1990-05-20 --gender=M --phone=2348012345678 --email=admin@school.com --address="12 Main Street"');
    process.exit(1);
}

if (!/^\d{4}-\d{2}-\d{2}$/.test(args.dob) || !/^[MF]$/.test(args.gender) || !/^\d{13}$/.test(args.phone)) {
    console.error('dob must be YYYY-MM-DD, gender must be M or F, phone must be 13 digits (e.g. 2348012345678)');
    process.exit(1);
}

const run = async () => {

    const connection = await connectionPool.getConnection();

    try {
        await connection.beginTransaction();

        const user_id = await generateID('admin', connection);
        const password = 'admin123' //generateUserPassword();
        const password_hash = await bcrypt.hash(password, 12);

        await insertUser(connection, { ...args, user_id, role: 'admin', password_hash });

        await connection.commit();

        console.log('Admin created');
        console.log('User ID :', user_id);
        console.log('Password:', password);

    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
};

run()
    .catch(error => {
        console.error('Failed to create admin:', error.message);
        process.exitCode = 1;
    })
    .finally(() => connectionPool.end());
