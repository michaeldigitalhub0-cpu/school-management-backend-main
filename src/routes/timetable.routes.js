
const router = require('express').Router();

const { validateToken } = require('../middleware/auth');
const { validateSchema, validateRole } = require('../middleware/validate');
const { timetableSchema } = require('../request_schemas/Timetable');
const {
    createTimeTable,
    updateTimeTable,
    removeTimeTable,
    getTimetableByArm,
    getMyTimetableTodayTeacher,
    getMyTimetableTodayStudent,
    getTimeTableGuardian
} = require('../services/timetable.service');


router.post('/new', validateToken, validateRole('admin'), validateSchema(timetableSchema), async (req, res) => {

    await createTimeTable(req.body);
    res.status(201).json({ success: true, message: 'Successful, record saved' });
});

router.get('/teacher/me/today', validateToken, validateRole('teacher'), async (req, res) => {
    const data = await getMyTimetableTodayTeacher(req.user.user_id);
    res.status(200).json({ success: true, data });
});

router.get('/student/me/today', validateToken, validateRole('student'), async (req, res) => {
    const data = await getMyTimetableTodayStudent(req.user.user_id);
    res.status(200).json({ success: true, data });
});

router.get('/guardian/ward/today', validateToken, validateRole('guardian'), async (req, res) => {

    const { id } = req.query;

    const data = await getTimeTableGuardian(req.user.user_id, id);
    res.status(200).json({ success: true, data });
});

router.get('/:id', validateToken, validateRole('admin', 'teacher'), async (req, res) => {
    const data = await getTimetableByArm(req.params.id);
    res.status(200).json({ success: true, data });
});

router.put('/update', validateToken, validateRole('admin'), validateSchema(timetableSchema), async (req, res) => {
    await updateTimeTable(req.body);
    res.status(200).json({ success: true, message: 'Successful, record updated' });
});

router.delete('/:armID', validateToken, validateRole('admin'), async (req, res) => {
    await removeTimeTable(req.params.armID);
    res.status(200).json({ success: true, message: 'Successful, record deleted' });
});
module.exports = router;
