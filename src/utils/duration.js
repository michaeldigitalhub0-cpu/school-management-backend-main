const UNIT_SECONDS = { s: 1, m: 60, h: 3600, d: 86400, w: 604800 };

/**
 * Parses values such as "15m", "7d" or "900" (plain number = seconds).
 * Returns the duration in seconds (for jwt expiresIn) and in
 * milliseconds (for cookie maxAge), which need different units.
 */
exports.parseDuration = (value, fallback) => {
    const raw = value === undefined || value === '' ? fallback : value;
    const match = /^(\d+)\s*([smhdw])?$/i.exec(String(raw).trim());

    if (!match) {
        throw new Error(`Invalid duration "${raw}". Use a number plus a unit, e.g. 15m, 12h or 7d`);
    }

    const seconds = Number(match[1]) * UNIT_SECONDS[(match[2] || 's').toLowerCase()];
    return { seconds, ms: seconds * 1000 };
};
