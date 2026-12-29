
const router = require('express').Router();

const { validateToken } = require('../middleware/auth');
const { validateSchema, validateRole } = require('../middleware/validate');
const { teacherSchema } = require('../request_schemas/Teacher');
const { createTeacher, getAllTeachers, getTeacherByID, updateTeacher, removeTeacher } = require('../services/teacher.service');

router.post('/new', validateToken, validateRole('admin'), validateSchema(teacherSchema), async (req, res) => {

    const data = await createTeacher(req.body);
    res.status(201).json({
        success: true,
        message: 'Successful, teacher created',
        data
    });
});

router.get('/all', validateToken, validateRole('admin'), async (req, res) => {

    const data = await getAllTeachers();
    res.status(200).json({ success: true, data });
});

router.get('/:id', validateToken, validateRole('admin'), async (req, res) => {

    const data = await getTeacherByID(req.params.id);
    res.status(200).json({ success: true, data });
});

router.put('/:id', validateToken, validateRole('admin'), validateSchema(teacherSchema), async (req, res) => {

    await updateTeacher(req.params.id, req.body);
    res.status(200).json({ success: true, message: 'Updated' });
});

router.delete('/:id', validateToken, validateRole('admin'), async (req, res) => {

    await removeTeacher(req.params.id);
    res.status(200).json({ success: true, message: 'Deleted' });
});

module.exports = router;
