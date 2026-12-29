
const router = require('express').Router();

const { validateToken } = require('../middleware/auth');
const { validateRole } = require('../middleware/validate');
const { getAllTeachers, getAllStudents, getAllCLasses, getCurrentAttendance, getRecentAnnouncement } = require('../services/dashboard_services/admin');
const { getMyDetailsStudent, getTimeTableStudent, getCurrentAttendanceStudent, getOverallAttendance } = require('../services/dashboard_services/student');
const { getMyDetailsTeacher, getTimeTable, getClassTimeTable, getCurrentAttendanceTeacher, getClassStudents } = require('../services/dashboard_services/teacher');

//====================== Teacher Dashboard ============================
router.get('/teacher/me', validateToken, validateRole('teacher'), async (req, res) => {

    const data = await getMyDetailsTeacher(req.user.user_id);
    res.status(200).json({ success: true, data });
});

router.get('/teacher/timetable/me', validateToken, validateRole('teacher'), async (req, res) => {

    const data = await getTimeTable(req.user.user_id);
    res.status(200).json({ success: true, data });
});

router.get('/teacher/timetable/:arm_id', validateToken, validateRole('teacher'), async (req, res) => {

    const data = await getClassTimeTable(req.params.arm_id);
    res.status(200).json({ success: true, data });
});

router.get('/teacher/attendance/today', validateToken, validateRole('teacher'), async (req, res) => {

    const data = await getCurrentAttendanceTeacher(req.user.user_id);
    res.status(200).json({ success: true, data });
});

router.get('/teacher/students', validateToken, validateRole('teacher'), async (req, res) => {

    const data = await getClassStudents(req.user.user_id);
    res.status(200).json({ success: true, data });
});

// ========================== Student dashboard ========================
router.get('/student/me', validateToken, validateRole('student'), async (req, res) => {

    const data = await getMyDetailsStudent(req.user.user_id);
    res.status(200).json({ success: true, data });
});

router.get('/student/timetable/:arm_id', validateToken, validateRole('student'), async (req, res) => {

    const data = await getTimeTableStudent(req.params.arm_id);
    res.status(200).json({ success: true, data });
});

router.get('/student/today/:arm_id', validateToken, validateRole('student'), async (req, res) => {

    const data = await getCurrentAttendanceStudent(req.params.arm_id, req.user.user_id);
    res.status(200).json({ success: true, data });
});

router.get('/student/overall/:arm_id', validateToken, validateRole('student'), async (req, res) => {

    const data = await getOverallAttendance(req.params.arm_id, req.user.user_id);
    res.status(200).json({ success: true, data });
});

// ==================== Admin =====================================

router.get('/admin/teachers', validateToken, validateRole('admin'), async (req, res) => {

    const data = await getAllTeachers();
    res.status(200).json({ success: true, data });
});

router.get('/admin/students', validateToken, validateRole('admin'), async (req, res) => {

    const data = await getAllStudents();
    res.status(200).json({ success: true, data });
});

router.get('/admin/classes', validateToken, validateRole('admin'), async (req, res) => {

    const data = await getAllCLasses();
    res.status(200).json({ success: true, data });
});

router.get('/admin/attendance', validateToken, validateRole('admin'), async (req, res) => {

    const data = await getCurrentAttendance();
    res.status(200).json({ success: true, data });
});

router.get('/admin/announcement/recent', validateToken, validateRole('admin'), async (req, res) => {

    const data = await getRecentAnnouncement();
    res.status(200).json({ success: true, data });
});

module.exports = router;