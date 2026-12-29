
const router = require('express').Router();

const { validateToken } = require('../middleware/auth');
const { validateSchema, validateRole } = require('../middleware/validate');
const { bursarySchema } = require('../request_schemas/Bursary');
const { createBursary, updateData, deleteData, getAll, getByID } = require('../services/bursary.service');

router.post('/new', validateToken, validateRole('admin'), validateSchema(bursarySchema), async (req, res) => {

    const { staff_id, password } = await createBursary(req.body);
    res.status(201).json({
        success: true,
        message: 'Successful, bursar created',
        data: { staff_id, password }
    });
});

router.get('/all', validateToken, validateRole('admin'), async (req, res) => {

    const data = await getAll();
    res.status(200).json({ success: true, data });
});

router.get('/:id', validateToken, validateRole('admin'), async (req, res) => {

    const data = await getByID(req.params.id);
    res.status(200).json({ success: true, data });
});

router.put('/:id', validateToken, validateRole('admin'), validateSchema(bursarySchema), async (req, res) => {

    await updateData(req.params.id, req.body);
    res.status(200).json({ success: true, message: 'Successful, bursar updated' });
});

router.delete('/:id', validateToken, validateRole('admin'), async (req, res) => {

    await deleteData(req.params.id);
    res.status(200).json({ success: true, message: 'Successful, bursar deleted' });
});

module.exports = router;
