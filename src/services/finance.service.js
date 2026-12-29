// File: finance.service.js - finance logic and database queries

const connectionPool = require("../config/database");
const { NotFoundError, ErrorHandler } = require('../middleware/errorHandler');
const { getCurrentSession } = require('../utils/dateUtils');

const setStudentTermFee = async (payload) => {

    const { group_id, term, fee_name, amount } = payload;
    const school_session = getCurrentSession();

    await connectionPool.execute(`
        INSERT INTO fee_structure (group_id, term, fee_name, school_session, amount)
        VALUES (?, ?, ?, ?, ?)
    `, [group_id, term, fee_name, school_session, amount]);
}

const recordStudentFee = async (bursar_id, payload) => {

    const {
        student_id,
        fee_id,
        amount_paid,
        payment_date,
        method,
        reference
    } = payload;

    const connection = await connectionPool.getConnection();

    try {
        await connection.beginTransaction();

        // locking the fee makes two payments saved at the same moment wait for each other
        await connection.execute('SELECT fee_id FROM fee_structure WHERE fee_id = ? FOR UPDATE', [fee_id]);

        const [rows] = await connection.execute(
            'SELECT balance FROM student_fee_balance WHERE student_id = ? AND fee_id = ?', [student_id, fee_id]
        );

        if (rows.length === 0) throw new NotFoundError('This fee does not apply to this student');

        const balance = Number(rows[0].balance);

        if (balance <= 0) throw new ErrorHandler('This fee is already fully paid', 409);
        if (amount_paid > balance) throw new ErrorHandler(`Amount is more than the balance of ${balance}`, 400);

        await connection.execute(`
            INSERT INTO fee_payment
            (student_id, fee_id, amount_paid, payment_date, method, reference, recorded_by)
            VALUES
            (?, ?, ?, ?, ?, ?, ?)
        `, [student_id, fee_id, amount_paid, payment_date, method, reference || null, bursar_id]);

        await connection.commit();

    } catch (error) {
        await connection.rollback();
        throw error;

    } finally {
        connection.release();
    }
}

const getStudentFeePaymentRecords = async (payment_date, student_id) => {

    const query = [];
    const parameters = [];

    if (payment_date) {
        query.push('fp.payment_date = ?');
        parameters.push(payment_date);
    }

    if (student_id) {
        query.push('fp.student_id = ?');
        parameters.push(student_id);
    }

    const [result] = await connectionPool.execute(`

        SELECT
            fp.payment_id,
            fp.fee_id,
            fs.fee_name,
            fp.student_id,
            CONCAT_WS(' ', usr.lName, usr.fName, usr.mName) AS full_name,
            fp.amount_paid,
            fp.payment_date,
            fp.method,
            fp.reference,
            fp.is_void,
            fp.void_reason
        FROM fee_payment fp
        JOIN user usr
            ON usr.user_id = fp.student_id
        JOIN fee_structure fs
            ON fs.fee_id = fp.fee_id
        ${query.length > 0 ? 'WHERE ' + query.join(' AND ') : ''}
        ORDER BY fp.payment_date DESC, fp.payment_id DESC
    `, parameters);

    return result;
}

const getStudentFeeBalance = async (student_id) => {

    const [result] = await connectionPool.execute(`
        SELECT * FROM student_fee_balance
        ${student_id ? 'WHERE student_id = ?' : ''}
    `, student_id ? [student_id] : []);

    return result;
}

// a payment is never deleted, only voided (and only by the bursar who recorded it)
const voidStudentFeePayment = async (payment_id, voided_by, reason) => {

    const [payment] = await connectionPool.execute(
        'SELECT recorded_by, is_void FROM fee_payment WHERE payment_id = ?', [payment_id]
    );

    if (payment.length === 0) throw new NotFoundError('Payment not found');
    if (payment[0].is_void) throw new ErrorHandler('Payment is already voided', 409);
    if (payment[0].recorded_by !== voided_by) throw new ErrorHandler('Only the bursar who recorded this payment can void it', 403);

    await connectionPool.execute(`
        UPDATE fee_payment
        SET is_void = 1, void_reason = ?
        WHERE payment_id = ?
    `, [reason, payment_id]);
}

const createPayroll = async (payload) => {

    const {
        payment_date,
        payment_period,
        staff_id,
        basic_salary,
        tax,
        bonus
    } = payload;

    const net_payment = payload.net_payment ?? (basic_salary - tax + bonus);

    await connectionPool.execute(`
        INSERT INTO payroll
        (payment_date, payment_period,
         staff_id, basic_salary,
         tax, bonus,
         net_payment)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [payment_date,
        payment_period,
        staff_id,
        basic_salary,
        tax, bonus,
        net_payment
    ])
}

const getAllPayRoll = async (payment_date, payment_period, staff_id) => {

    const query = [];
    const parameters = [];

    if (payment_date) {
        query.push('payment_date = ?');
        parameters.push(payment_date);
    }
    if (payment_period) {
        query.push('payment_period = ?');
        parameters.push(payment_period);
    }
    if (staff_id) {
        query.push('staff_id = ?');
        parameters.push(staff_id);
    }

    const [result] = await connectionPool.execute(`
        SELECT * FROM payroll
        ${query.length > 0 ? 'WHERE ' + query.join(' AND ') : ''}
        ORDER BY payment_date DESC, payroll_id DESC
    `, parameters);

    return result;
}

module.exports = {
    setStudentTermFee,
    recordStudentFee,
    getStudentFeePaymentRecords,
    getStudentFeeBalance,
    voidStudentFeePayment,
    createPayroll,
    getAllPayRoll
}