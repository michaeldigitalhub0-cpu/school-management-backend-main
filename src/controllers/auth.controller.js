// File: auth.controller.js - Handles the auth requests (cookies and responses)


const { generateToken, generateRefreshToken } = require('../middleware/auth');
const { NotFoundError } = require('../middleware/errorHandler');
const { isProd, accessKeyTimeoutMs, refreshKeyTimeoutMs } = require('../config/constants');
const { getUser, updateUser } = require('../services/user.service');
const { verifyLogin } = require('../services/auth.service');

exports.login = async (req, res, next) => {

    try {
        const { user_id, user_password, user_role } = req.body;

        const user = await verifyLogin(user_id, user_password, user_role);

        const token = generateToken({ user_id: user.user_id, user_role: user.user_role });
        const refreshToken = generateRefreshToken({ user_id: user.user_id, user_role: user.user_role });

        const cookieBase = {
            httpOnly: true,
            secure: isProd,
            sameSite: isProd ? 'none' : 'lax',
        };

        res.cookie('access_token', token, {
            ...cookieBase,
            maxAge: accessKeyTimeoutMs,
        });

        res.cookie('refresh_token', refreshToken, {
            ...cookieBase,
            maxAge: refreshKeyTimeoutMs,
            path: '/api/auth/refresh',
        });

        res.json({ success: true, message: 'Login successful' });

    } catch (error) {
        next(error);
    }
};

exports.getLoggedIn = async (req, res, next) => {

    try {
        const data = await getUser(req.user.user_id);

        if (data.length === 0) throw new NotFoundError('User not found');

        res.status(200).json({
            success: true,
            data: {
                user_name: data[0].fName,
                full_name: data[0].full_name,
                user_id: data[0].user_id,
                phone: data[0].phone,
                user_role: req.user.user_role,
            },
        });
    } catch (error) {
        next(error);
    }
}

exports.updateMe = async (req, res, next) => {

    try {
        await updateUser(req.user.user_id, req.body);
        res.status(200).json({ success: true, message: 'Profile updated' });
    } catch (error) {
        next(error);
    }
};

exports.logout = (req, res) => {
    res.clearCookie('access_token');
    res.clearCookie('refresh_token', { path: '/api/auth/refresh' });
    res.status(200).json({ success: true, message: 'Logged out' });
};