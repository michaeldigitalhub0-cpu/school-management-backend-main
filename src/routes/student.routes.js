
const { validateToken } = require('../middleware/auth');
const { validateSchema, validateRole } = require('../middleware/validate');
const { studentSchema } = require('../request_schemas/Student');
const { getAll, update, createStudent, remove, getStudent, getWard } = require('../services/student.service');

const studentRoute = require('express').Router();

studentRoute.post('/new', validateToken, validateRole('admin'), validateSchema(studentSchema), async (req, res) => {

    const data = await createStudent(req.body);
    res.status(201).json({ success: true, message: 'Successful, student added', data });
});

studentRoute.get('/all', validateToken, validateRole('admin'), async (req, res) => {

    const students = await getAll();
    res.status(200).json({ success: true, data: students });
});

studentRoute.get('/:studentID', validateToken, validateRole('admin'), async (req, res) => {

    const { studentID } = req.params;

    const students = await getStudent(studentID);
    res.status(200).send(students);
});

studentRoute.get('/guardian/ward', validateToken, validateRole('guardian'), async (req, res) => {

    const data = await getWard(req.user.user_id);

    res.status(200).json({ success: true, data });
});

studentRoute.put('/:id', validateToken, validateRole('admin'), validateSchema(studentSchema), async (req, res) => {

    await update(req.params.id, req.body);
    res.status(200).json({ success: true, message: 'updated' });
});

studentRoute.delete('/:id', validateToken, validateRole('admin'), async (req, res) => {

    await remove(req.params.id);
    res.status(200).json({ success: true, message: 'Deleted' });
});

module.exports = studentRoute;
