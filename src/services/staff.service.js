const bcrypt = require('bcryptjs');

const connectionPool = require('../config/database');
const { NotFoundError } = require('../middleware/errorHandler');
const { generateID } = require('../utils/idGenerator');
const { generateUserPassword } = require('../utils/passwordGenerator');
const { getCurrentDay } = require('../utils/dateUtils');
const { insertUser } = require('./user.service');

// Every staff member has a user row + a school_staff row + one role table row
const ROLE_TABLE = Object.freeze({
    teacher: 'school_teacher',
    principal: 'school_principal',
    bursary: 'school_bursary'
});

// Creates user + school_staff + role table rows. Must be called inside a transaction.
const createStaffAccount = async (connection, payload, role) => {

    const { fName, lName, mName, dob, gender, email, phone, address, salary } = payload;

    const staff_id = await generateID('staff', connection);
    const password = generateUserPassword();
    const password_hash = await bcrypt.hash(password, 12);

    await insertUser(connection, {
        user_id: staff_id, fName, lName, mName, dob, gender, email, phone, address, role, password_hash
    });

    await connection.execute(
        'INSERT INTO school_staff (staff_id, salary, date_joined) VALUES (?, ?, ?)',
        [staff_id, salary ?? null, getCurrentDay()]
    );

    await connection.execute(`INSERT INTO ${ROLE_TABLE[role]} (staff_id) VALUES (?)`, [staff_id]);

    return { staff_id, password };
};

// Updates the personal details (and salary, if given). Must be called inside a transaction.
const updateStaffAccount = async (connection, staff_id, payload, role) => {

    const { fName, lName, mName, dob, gender, email, phone, address, salary } = payload;

    const [existing] = await connection.execute(
        'SELECT user_id FROM user WHERE user_id = ? AND user_role = ?',
        [staff_id, role]
    );
    if (existing.length === 0) throw new NotFoundError(`${role} not found`);

    await connection.execute(`
        UPDATE user
        SET fName = ?, lName = ?, mName = ?, dob = ?, gender = ?, email = ?, phone = ?, contact_address = ?
        WHERE user_id = ?
    `, [fName, lName, mName || null, dob, gender, email || null, phone, address, staff_id]);

    if (salary !== undefined) {
        await connection.execute('UPDATE school_staff SET salary = ? WHERE staff_id = ?', [salary, staff_id]);
    }
};

// Deleting the user row cascades to school_staff and the role table
const deleteStaffAccount = async (connection, staff_id, role) => {

    const [result] = await connection.execute(
        'DELETE FROM user WHERE user_id = ? AND user_role = ?',
        [staff_id, role]
    );

    if (result.affectedRows === 0) throw new NotFoundError(`${role} not found`);
};

const getAllStaff = async (role = null) => {

    const [data] = await connectionPool.execute(`
        SELECT
            usr.user_id AS staff_id,
            usr.user_role AS role,
            usr.fName, usr.lName, usr.mName,
            usr.gender, usr.dob,
            usr.email, usr.phone, usr.contact_address,
            st.salary, st.date_joined
        FROM school_staff st
        JOIN user usr ON usr.user_id = st.staff_id
        ${role ? 'WHERE usr.user_role = ?' : ''}
        ORDER BY st.staff_id
    `, role ? [role] : []);

    return data;
};

const getStaffByID = async (staff_id, role = null) => {

    const staff = (await getAllStaff(role)).find(member => member.staff_id === staff_id);

    if (!staff) throw new NotFoundError('Staff not found');

    return staff;
};

const updateStaffSalary = async (staff_id, salary) => {

    const [existing] = await connectionPool.execute('SELECT staff_id FROM school_staff WHERE staff_id = ?', [staff_id]);
    if (existing.length === 0) throw new NotFoundError('Staff not found');

    await connectionPool.execute('UPDATE school_staff SET salary = ? WHERE staff_id = ?', [salary, staff_id]);
};

module.exports = {
    createStaffAccount,
    updateStaffAccount,
    deleteStaffAccount,
    getAllStaff,
    getStaffByID,
    updateStaffSalary
};
