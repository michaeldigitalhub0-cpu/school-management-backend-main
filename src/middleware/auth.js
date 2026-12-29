const jwt = require('jsonwebtoken');
const {
    accessKey,
    accessKeyTimeout,
    accessKeyTimeoutMs,
    refreshKey,
    refreshKeyTimeout,
    isProd
} = require('../config/constants');
const { ValidationErrorHandler } = require('./errorHandler');

exports.generateToken = (payload) => {
    return jwt.sign(payload, accessKey, { expiresIn: accessKeyTimeout });
};

exports.generateRefreshToken = (payload) => {
    return jwt.sign(payload, refreshKey, { expiresIn: refreshKeyTimeout });
};

exports.validateToken = (req, res, next) => {

    const token = req.cookies.access_token;

    if (!token) {
        return next(new ValidationErrorHandler('access token not supplied', 403));
    }

    jwt.verify(token, accessKey, (error, data) => {
        if (error) {
            return next(new ValidationErrorHandler('Invalid or expired token', 403));
        }

        req.user = data;
        next();
    });
};

exports.refreshAccessToken = (req, res, next) => {
    const token = req.cookies.refresh_token;

    if (!token) {
        return next(new ValidationErrorHandler('Refresh token not supplied', 401));
    }

    jwt.verify(token, refreshKey, (error, data) => {
        if (error) {
            return next(new ValidationErrorHandler('Invalid or expired refresh token', 401));
        }

        const newAccessToken = exports.generateToken({
            user_id: data.user_id,
            user_role: data.user_role
        });

        res.cookie('access_token', newAccessToken, {
            httpOnly: true,
            secure: isProd,
            sameSite: isProd ? 'none' : 'lax',
            maxAge: accessKeyTimeoutMs,
        });

        res.status(200).json({ success: true, message: 'Access token refreshed' });
    });
};
