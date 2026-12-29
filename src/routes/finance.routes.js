const { validateToken } = require('../middleware/auth');
const { validateRole, validateSchema } = require('../middleware/validate');
const { studentFeeSchema, studentFeePaymentSchema, voidSchema, staffPayroleSchema } = require('../request_schemas/Finance');
const { setStudentTermFee, recordStudentFee, getStudentFeePaymentRecords, getStudentFeeBalance, voidStudentFeePayment, createPayroll, getAllPayRoll } = require('../services/finance.service');

const router = require('express').Router();

router.post('/student/fee/new', validateToken, validateRole('bursary'), validateSchema(studentFeeSchema), async (req, res) => {

    await setStudentTermFee(req.body);
    res.status(201).json({ success: true, message: 'Student term fee created' });
})

router.post('/student/payment/new', validateToken, validateRole('bursary'), validateSchema(studentFeePaymentSchema), async (req, res) => {

    await recordStudentFee(req.user.user_id, req.body);
    res.status(201).json({ success: true, message: 'Student payment recorded' });
})

// optional filters: ?payment_date=YYYY-MM-DD&student_id=STU260001
router.get('/student/payments', validateToken, validateRole('bursary', 'principal'), async (req, res) => {

    const { payment_date, student_id } = req.query;

    const data = await getStudentFeePaymentRecords(payment_date, student_id);
    res.json({ success: true, data });
})

// optional filter: ?student_id=STU260001
router.get('/student/fee/balance', validateToken, validateRole('bursary', 'principal'), async (req, res) => {

    const data = await getStudentFeeBalance(req.query.student_id);
    res.json({ success: true, data });
})

router.patch('/student/payment/void', validateToken, validateRole('bursary'), validateSchema(voidSchema), async (req, res) => {

    const { payment_id, reason } = req.body;
    await voidStudentFeePayment(payment_id, req.user.user_id, reason);
    res.json({ success: true, message: 'Payment successfully voided' })
})

router.post('/staff/payroll', validateToken, validateRole('bursary'), validateSchema(staffPayroleSchema), async (req, res) => {

    await createPayroll(req.body);
    res.status(201).json({ success: true, message: 'Staff paid successfully' })
})

router.get('/staff/payroll/all', validateToken, validateRole('bursary', 'principal'), async (req, res) => {

    const data = await getAllPayRoll();
    res.json({ success: true, data });
})

// optional filters: ?payment_date=...&payment_period=...&staff_id=...
router.get('/staff/payroll', validateToken, validateRole('bursary', 'principal'), async (req, res) => {

    const { payment_date, payment_period, staff_id } = req.query;
    const data = await getAllPayRoll(payment_date, payment_period, staff_id);
    res.json({ success: true, data });
})

const ledger = require('../services/ledger.service');
const { expenditureSchema, budgetSchema } = require('../request_schemas/Finance');

const bursar = [validateToken, validateRole('bursary')];
const viewer = [validateToken, validateRole('bursary', 'principal')];

router.get('/options', viewer, async (req, res) => {
    res.json({ success: true, data: await ledger.getOptions() });
})

router.get('/balances', viewer, async (req, res) => {
    res.json({ success: true, data: await ledger.getBalances() });
})

for (const [table, schema] of [['expenditure', expenditureSchema], ['budget', budgetSchema]]) {

    router.get(`/${table}`, viewer, async (req, res) => {
        res.json({ success: true, data: await ledger.list(table) });
    })

    router.post(`/${table}`, table === 'budget' ? viewer : bursar, validateSchema(schema), async (req, res) => {
        await ledger.save(table, req.body);
        res.status(201).json({ success: true, message: 'Record saved' });
    })

    router.put(`/${table}/:id`, table === 'budget' ? viewer : bursar, validateSchema(schema), async (req, res) => {
        await ledger.save(table, req.body, req.params.id);
        res.json({ success: true, message: 'Record updated' });
    })

    router.delete(`/${table}/:id`, bursar, async (req, res) => {
        await ledger.remove(table, req.params.id);
        res.json({ success: true, message: 'Record deleted' });
    })
}

module.exports = router;
