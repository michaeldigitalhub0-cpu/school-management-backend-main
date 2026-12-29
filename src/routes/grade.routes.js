
const router = require('express').Router();

const { validateToken } = require('../middleware/auth');
const { validateSchema, validateRole } = require('../middleware/validate');
const { gradeSchema, gradeUpdateSchema } = require('../request_schemas/Grade');
const { saveStudentGrade, getGrades, updateGrade, removeGrade } = require('../services/grade.service');

router.post('/new', validateToken, validateRole('teacher'), validateSchema(gradeSchema), async (req, res) => {

    await saveStudentGrade(req.user.user_id, req.body);
    res.status(201).json({ success: true, message: 'Successful, record saved' });
});

router.get('/all', validateToken, validateRole('student', 'admin', 'teacher', 'guardian'), async (req, res) => {

    const data = await getGrades(req.user.user_id, req.user.user_role);
    res.status(200).json({ success: true, data });
});

router.put('/:id', validateToken, validateRole('teacher'), validateSchema(gradeUpdateSchema), async (req, res) => {

    await updateGrade(req.params.id, req.user.user_id, req.body);
    res.status(200).json({ success: true, message: 'Successful, record updated' });
});

router.delete('/:id', validateToken, validateRole('teacher'), async (req, res) => {

    await removeGrade(req.params.id, req.user.user_id);
    res.status(200).json({ success: true, message: 'Successful, record deleted' });
});

module.exports = router;
