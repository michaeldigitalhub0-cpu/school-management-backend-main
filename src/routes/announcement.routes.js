// File: announcement.routes.js - announcement endpoints: checks login, role and data, then calls the service


const router = require('express').Router();

const { validateToken } = require('../middleware/auth');
const { validateSchema, validateRole } = require('../middleware/validate');
const { announcementSchemaAdmin, announcementSchemaTeacher } = require('../request_schemas/Announcement');
const {
    createAnouncement,
    getAnnouncementAdmin,
    getAnnouncementTeacher,
    getAnnouncementStudent,
    updateAnnouncement,
    removeAnnouncement,
    getAnnouncementGuardian
} = require('../services/announcement.service');

router.post(
    '/admin/new',
    validateToken,
    validateRole('admin'),
    validateSchema(announcementSchemaAdmin),
    async (req, res) => {
        await createAnouncement(req.user.user_id, req.body);
        res.status(201).json({ success: true, message: 'posted' });
    }
);

router.post(
    '/teacher/new',
    validateToken,
    validateRole('teacher'),
    validateSchema(announcementSchemaTeacher),
    async (req, res) => {
        await createAnouncement(req.user.user_id, req.body);
        res.status(201).json({ success: true, message: 'posted' });
    }
);

// the bursar can post to any audience and change their own posts
router.post('/bursary/new', validateToken, validateRole('bursary'), validateSchema(announcementSchemaAdmin), async (req, res) => {

    await createAnouncement(req.user.user_id, req.body);
    res.status(201).json({ success: true, message: 'posted' });
});

router.put('/bursary/:id', validateToken, validateRole('bursary'), validateSchema(announcementSchemaAdmin), async (req, res) => {

    await updateAnnouncement(req.params.id, req.user.user_id, req.user.user_role, req.body);
    res.status(200).json({ success: true, message: 'Updated' });
});

router.get('/admin/all', validateToken, validateRole('admin'), async (req, res) => {

    const data = await getAnnouncementAdmin(Number(req.query.limit));
    res.status(200).json({ success: true, data });
});

router.get('/teacher/all', validateToken, validateRole('teacher'), async (req, res) => {

    const data = await getAnnouncementTeacher(req.user.user_id, Number(req.query.limit));
    res.status(200).json({ success: true, data });
});

router.get('/student/all', validateToken, validateRole('student'), async (req, res) => {

    const data = await getAnnouncementStudent(req.user.user_id, Number(req.query.limit));
    res.status(200).json({ success: true, data });
});

router.get('/guardian/all', validateToken, validateRole('guardian'), async (req, res) => {

    const data = await getAnnouncementGuardian(req.user.user_id, Number(req.query.limit));
    res.status(200).json({ success: true, data });
});

router.get(['/principal/all', '/bursary/all'], validateToken, validateRole('principal', 'bursary'), async (req, res) => {

    const data = await getAnnouncementTeacher(req.user.user_id, Number(req.query.limit));
    res.status(200).json({ success: true, data });
});

router.put(
    '/admin/:id',
    validateToken,
    validateRole('admin'),
    validateSchema(announcementSchemaAdmin),
    async (req, res) => {

        await updateAnnouncement(req.params.id, req.user.user_id, req.user.user_role, req.body);
        res.status(200).json({ success: true, message: 'Updated' });
    }
);

router.put(
    '/teacher/:id',
    validateToken,
    validateRole('teacher'),
    validateSchema(announcementSchemaTeacher),
    async (req, res) => {

        await updateAnnouncement(req.params.id, req.user.user_id, req.user.user_role, req.body);
        res.status(200).json({ success: true, message: 'Updated' });
    }
);

router.delete('/:id', validateToken, validateRole('admin', 'teacher', 'bursary'), async (req, res) => {

    await removeAnnouncement(req.params.id, req.user.user_id, req.user.user_role);
    res.status(200).json({ success: true, message: 'Deleted' });
});

module.exports = router;