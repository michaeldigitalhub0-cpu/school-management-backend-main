const connectionPool = require('../config/database');
const { NotFoundError } = require('../middleware/errorHandler');
const { generateID } = require('../utils/idGenerator');

// table and column names only ever come from this list, never from the request
const TABLES = {
    expenditure: { id: 'expenditure_id', columns: ['category', 'vendor', 'amount', 'date_incurred'] },
    budget: { id: 'budget_id', columns: ['category', 'term', 'planned_amount', 'actual_amount', 'description'] }
};

const list = async (table) => {
    const [data] = await connectionPool.execute(`SELECT * FROM ${table} ORDER BY ${TABLES[table].id} DESC`);
    return data;
};

const save = async (table, payload, id) => {
    const { id: key, columns } = TABLES[table];
    const values = columns.map(column => payload[column] ?? 0);

    if (!id) {
        const newID = await generateID(table);
        await connectionPool.execute(
            `INSERT INTO ${table} (${key}, ${columns.join(', ')}) VALUES (?${', ?'.repeat(columns.length)})`,
            [newID, ...values]
        );
        return;
    }

    const [result] = await connectionPool.execute(
        `UPDATE ${table} SET ${columns.map(c => `${c} = ?`).join(', ')} WHERE ${key} = ?`, [...values, id]
    );
    if (result.affectedRows === 0) throw new NotFoundError('Record not found');
};

const remove = async (table, id) => {
    const [result] = await connectionPool.execute(`DELETE FROM ${table} WHERE ${TABLES[table].id} = ?`, [id]);
    if (result.affectedRows === 0) throw new NotFoundError('Record not found');
};

// what the bursar needs to fill the drop downs
const getOptions = async () => {
    const [groups] = await connectionPool.execute('SELECT group_id, group_name FROM class_group ORDER BY group_name');
    const [staff] = await connectionPool.execute(`
        SELECT st.staff_id, st.salary, CONCAT_WS(' ', u.lName, u.fName) AS full_name
        FROM school_staff st JOIN user u ON u.user_id = st.staff_id`);
    return { groups, staff };
};

const getBalances = async () => {
    const [data] = await connectionPool.execute(`
        SELECT b.*, fs.school_session, cg.group_name, CONCAT_WS(' ', u.lName, u.fName) AS full_name
        FROM student_fee_balance b
        JOIN fee_structure fs ON fs.fee_id = b.fee_id
        JOIN class_group cg ON cg.group_id = fs.group_id
        JOIN user u ON u.user_id = b.student_id
        ORDER BY b.balance DESC`);
    return data;
};

module.exports = { list, save, remove, getOptions, getBalances };
