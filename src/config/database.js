const mysql = require('mysql2/promise');
const fs = require('fs');
const {
    database_user,
    database_host,
    database_port,
    database_password,
    database_name,
    isProd
} = require('./constants');

const poolConfig = {
    database: database_name,
    user: database_user,
    host: database_host,
    port: Number(database_port) || 3306,
    password: database_password,
    waitForConnections: true,
    connectionLimit: 5,
    queueLimit: 0,
    idleTimeout: 300_000,
    enableKeepAlive: true,
    dateStrings: true
};

if (isProd) {
    const ssl = { minVersion: 'TLSv1.2', rejectUnauthorized: true };

    if (process.env.CA_PATH) {
        ssl.ca = fs.readFileSync(process.env.CA_PATH);
    }

    poolConfig.ssl = ssl;
}

module.exports = mysql.createPool(poolConfig);
