
const { validateToken } = require('../middleware/auth');
const { validateSchema, validateRole } = require('../middleware/validate');
const { attendanceSchema, attendanceUpdateSchema } = require('../request_schemas/Attendance');
const { getAll, updateStudentAttendance, getStudentAttendanceStudent, saveAttendance, removeAttendance, getClassAttendanceAdmin, getClassAttendanceTeacher, getWardAttendance } = require('../services/attendance.service');

const router = require('express').Router();

router.get('/all', validateToken, validateRole('admin'), async (req, res) => {

    const data = await getAll();
    res.status(200).json({ success: true, data });
});


router.get('/teacher', validateToken, validateRole('teacher'), async (req, res) => {  //teacher-dashboard

    const data = await getClassAttendanceTeacher(req.user.user_id);
    res.status(200).json({ success: true, data });
})

router.get('/guardian/ward', validateToken, validateRole('guardian'), async (req, res) => {  //teacher-dashboard

    const { id } = req.query;
    const data = await getWardAttendance(req.user.user_id, id);
    res.status(200).json({ success: true, data });
})

router.get('/student/me', validateToken, validateRole('student'), async (req, res) => {  // the student id comes from the token, so nobody can read another student's record

    const data = await getStudentAttendanceStudent(req.user.user_id);
    res.status(200).json({ success: true, data });
});

router.put('/update/:id', validateToken, validateRole('teacher'), validateSchema(attendanceUpdateSchema), async (req, res) => {

    await updateStudentAttendance(req.params.id, req.user.user_id, req.body);
    res.status(200).json({ success: true, message: 'Successful, attendance record updated' });
});

router.get('/:class', validateToken, validateRole('admin'), async (req, res) => {

    const data = await getClassAttendanceAdmin(req.params.class);
    res.status(200).json({ success: true, data });
});

router.post('/new', validateToken, validateRole('teacher'), validateSchema(attendanceSchema), async (req, res) => {

    await saveAttendance(req.user.user_id, req.body);
    res.status(201).json({ success: true, message: 'Attendance saved for today' });
});

router.delete('/:id', validateToken, validateRole('teacher'), async (req, res) => {

    await removeAttendance(req.params.id, req.user.user_id);
    res.status(200).json({ success: true, message: 'Attendance successfully deleted' });
});

module.exports = router;
