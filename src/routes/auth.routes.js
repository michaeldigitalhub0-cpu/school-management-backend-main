
const router = require('express').Router();

const { validateSchema } = require('../middleware/validate');
const { refreshAccessToken, validateToken } = require('../middleware/auth');
const authController = require('../controllers/auth.controller');
const { loginSchema, updateProfileSchema } = require('../request_schemas/Auth');

router.post('/login', validateSchema(loginSchema), authController.login);
router.get('/me', validateToken, authController.getLoggedIn)
router.put('/me', validateToken, validateSchema(updateProfileSchema), authController.updateMe);
router.post('/refresh', refreshAccessToken);
router.post('/logout', authController.logout);

module.exports = router;
