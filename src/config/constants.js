const { parseDuration } = require('../utils/duration');

const nodeEnv = process.env.NODE_ENV || 'development';
const isProd = nodeEnv.toLowerCase() === 'production';

// ============= SERVER CONSTANTS ============
const server_port = process.env.SERVER_PORT || 5000;
const server_host = isProd ? (process.env.SERVER_HOST || '0.0.0.0') : '127.0.0.1';
const client_url = process.env.REQUEST_URL;

// ============= EMAIL =======================
const emailService = process.env.EMAIL_SERVICE;
const emailFrom = process.env.EMAIL_FROM || 'onboarding@resend.dev';

// ============= AUTHENTICATION ==============
const accessKey = process.env.ACCESS_KEY;
const refreshKey = process.env.REFRESH_KEY;

const accessDuration = parseDuration(process.env.ACCESS_KEY_TIMEOUT, '15m');
const refreshDuration = parseDuration(process.env.REFRESH_KEY_TIMEOUT, '7d');

// seconds -> jsonwebtoken expiresIn, milliseconds -> cookie maxAge
const accessKeyTimeout = accessDuration.seconds;
const accessKeyTimeoutMs = accessDuration.ms;
const refreshKeyTimeout = refreshDuration.seconds;
const refreshKeyTimeoutMs = refreshDuration.ms;

if (!accessKey || !refreshKey) {
    console.warn('ACCESS_KEY / REFRESH_KEY are not set, logins will fail until they are added to .env');
}

// ============= DATABASE CONSTANTS ==========
const database_user = process.env.DB_USER || 'root';
const database_password = process.env.DB_PASSWORD || '';
const database_host = process.env.DB_HOST || '127.0.0.1';
const database_port = process.env.DB_PORT || 3306;
const database_name = process.env.DB_NAME || 'school_management_system';

module.exports = {
    nodeEnv,
    isProd,
    server_port,
    server_host,
    client_url,
    accessKey,
    refreshKey,
    accessKeyTimeout,
    accessKeyTimeoutMs,
    refreshKeyTimeout,
    refreshKeyTimeoutMs,
    emailService,
    emailFrom,
    database_host,
    database_password,
    database_port,
    database_user,
    database_name
};
