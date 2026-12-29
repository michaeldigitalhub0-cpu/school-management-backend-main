const connectionPool = require('../config/database');
const { NotFoundError, ErrorHandler } = require('../middleware/errorHandler');
const { sendEmail, buildCredentialsEmail } = require('../utils/emailUtils');
const { createStaffAccount, updateStaffAccount, deleteStaffAccount } = require('./staff.service');

const createPrincipal = async (payload) => {

    const { staff_id, email, class_domain } = payload;

    const connection = await connectionPool.getConnection();

    try {
        await connection.beginTransaction();

        const [domain] = await connection.execute(
            'SELECT domain_name, principal_id FROM class_domain WHERE domain_id = ?',
            [class_domain]
        );

        if (domain.length === 0) throw new NotFoundError('Failed, class domain not registered yet');
        if (domain[0].principal_id) throw new ErrorHandler('This class domain already has a principal', 409);

        const [teacher] = await connection.execute(
            'SELECT staff_id FROM school_teacher WHERE staff_id = ?',
            [staff_id]
        );

        if (teacher.length === 0) throw new NotFoundError('Failed, teacher not registered yet');
        await connection.execute(
            'INSERT INTO school_principal VALUES (?)', [staff_id]
        )
        await connection.execute('UPDATE class_domain SET principal_id = ? WHERE domain_id = ?', [teacher[0].staff_id, class_domain]);

        await connection.commit();

        sendEmail(email, buildCredentialsEmail({
            intro: 'Congratulations on your promotion, your principal account has been created.',
            id: staff_id,
            role: 'Principal',
            note: `You will be heading the ${domain[0].domain_name} class(es)`
        }));

    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

const principalQuery = (where = '') => `
    SELECT
        usr.user_id AS staff_id,
        CONCAT_WS(' ', usr.lName, usr.fName, usr.mName) AS full_name,
        usr.gender, usr.email, usr.phone,
        st.salary, st.date_joined,
        cd.domain_id, cd.domain_name
    FROM school_principal sp
    JOIN school_staff st ON st.staff_id = sp.staff_id
    JOIN user usr ON usr.user_id = sp.staff_id
    LEFT JOIN class_domain cd ON cd.principal_id = sp.staff_id
    ${where}
    ORDER BY sp.staff_id
`;

const getAll = async () => {

    const [data] = await connectionPool.execute(principalQuery());

    return data;
}

const getByID = async (staff_id) => {

    const [data] = await connectionPool.execute(principalQuery('WHERE sp.staff_id = ?'), [staff_id]);

    if (data.length === 0) throw new NotFoundError('Principal not found');

    return data;
}

const updateData = async (staff_id, payload) => {

    await getByID(staff_id);
    await connectionPool.execute('UPDATE class_domain SET principal_id = NULL WHERE principal_id = ?', [staff_id]);
    await connectionPool.execute('UPDATE class_domain SET principal_id = ? WHERE domain_id = ?', [staff_id, payload.class_domain]);
}

// only removes the principal position, the teacher account stays
const deleteData = async (staff_id) => {

    const [result] = await connectionPool.execute('DELETE FROM school_principal WHERE staff_id = ?', [staff_id]);
    if (result.affectedRows === 0) throw new NotFoundError('Principal not found');
}

module.exports = { createPrincipal, getAll, getByID, updateData, deleteData };
