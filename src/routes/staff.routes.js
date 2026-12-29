
const router = require('express').Router();

const { validateToken } = require('../middleware/auth');
const { validateSchema, validateRole } = require('../middleware/validate');
const { salarySchema } = require('../request_schemas/Staff');
const { getAllStaff, getStaffByID, updateStaffSalary } = require('../services/staff.service');

const STAFF_ROLES = ['teacher', 'principal', 'bursary'];

// every staff member (teachers, principals, bursars), optionally filtered with ?role=teacher
router.get('/all', validateToken, validateRole('admin'), async (req, res) => {

    const { role } = req.query;

    if (role && !STAFF_ROLES.includes(role)) {
        return res.status(400).json({ success: false, message: `role must be one of: ${STAFF_ROLES.join(', ')}` });
    }

    const data = await getAllStaff(role);
    res.status(200).json({ success: true, data });
});

router.get('/:id', validateToken, validateRole('admin'), async (req, res) => {

    const data = await getStaffByID(req.params.id);
    res.status(200).json({ success: true, data });
});

router.patch('/:id/salary', validateToken, validateRole('admin'), validateSchema(salarySchema), async (req, res) => {

    await updateStaffSalary(req.params.id, req.body.salary);
    res.status(200).json({ success: true, message: 'Successful, salary updated' });
});

module.exports = router;
