const crypto = require('crypto');
const { findUserByUsername } = require('./users');

const COOKIE_NAME = 'tm_admin';
const SESSION_TTL_MS = 86_400_000;
const HMAC_ALGORITHM = 'sha256';
const PAYLOAD_USERNAME_KEY = 'u';
const PAYLOAD_EXPIRY_KEY = 'exp';
const PAYLOAD_FINGERPRINT_KEY = 'pf';
const FINGERPRINT_LENGTH = 32;
const TOKEN_SEPARATOR = '.';
const NODE_ENV_PRODUCTION = 'production';
const COOKIE_PATH = '/';
const COOKIE_SAME_SITE = 'Lax';
const COMPARE_HMAC_KEY = 'toolenmap-admin-compare';
const HTTP_UNAUTHORIZED = 401;
const HTTP_SERVICE_UNAVAILABLE = 503;
const ERROR_NOT_CONFIGURED = 'SESSION_SECRET is not set';

function readEnvTrimmed(key) {
    const value = process.env[key];
    return typeof value === 'string' ? value.trim() : '';
}

function readSessionSecret() {
    return readEnvTrimmed('SESSION_SECRET');
}

function isAdminAuthConfigured() {
    return readSessionSecret() !== '';
}

function digestUtf8(value) {
    return crypto
        .createHmac(HMAC_ALGORITHM, COMPARE_HMAC_KEY)
        .update(Buffer.from(String(value), 'utf8'))
        .digest();
}

function secretsMatch(provided, expected) {
    return crypto.timingSafeEqual(digestUtf8(provided), digestUtf8(expected));
}

function signPayloadPart(payloadPart) {
    return crypto
        .createHmac(HMAC_ALGORITHM, readSessionSecret())
        .update(payloadPart)
        .digest('base64url');
}

// Binding the token to a digest of the stored password hash makes every cookie
// issued before a password change unusable, without a session table.
function passwordFingerprint(passwordHash) {
    return crypto
        .createHmac(HMAC_ALGORITHM, readSessionSecret())
        .update(String(passwordHash))
        .digest('base64url')
        .slice(0, FINGERPRINT_LENGTH);
}

function createSessionToken(username, passwordHash) {
    const payload = JSON.stringify({
        [PAYLOAD_USERNAME_KEY]: username,
        [PAYLOAD_EXPIRY_KEY]: Date.now() + SESSION_TTL_MS,
        [PAYLOAD_FINGERPRINT_KEY]: passwordFingerprint(passwordHash),
    });
    const payloadPart = Buffer.from(payload, 'utf8').toString('base64url');
    return `${payloadPart}${TOKEN_SEPARATOR}${signPayloadPart(payloadPart)}`;
}

function parseCookieHeader(cookieHeader) {
    const cookies = {};
    if (typeof cookieHeader !== 'string' || cookieHeader.trim() === '') {
        return cookies;
    }
    for (const part of cookieHeader.split(';')) {
        const separatorIndex = part.indexOf('=');
        if (separatorIndex < 0) {
            continue;
        }
        const name = part.slice(0, separatorIndex).trim();
        const value = part.slice(separatorIndex + 1).trim();
        if (name) {
            cookies[name] = value;
        }
    }
    return cookies;
}

function readSessionToken(req) {
    const cookies = parseCookieHeader(req.headers.cookie);
    return cookies[COOKIE_NAME] || '';
}

function verifySessionToken(token) {
    if (typeof token !== 'string' || token === '') {
        return null;
    }
    const separatorIndex = token.indexOf(TOKEN_SEPARATOR);
    if (separatorIndex < 1) {
        return null;
    }
    const payloadPart = token.slice(0, separatorIndex);
    const providedHmac = token.slice(separatorIndex + 1);
    const expectedHmac = signPayloadPart(payloadPart);
    if (!secretsMatch(providedHmac, expectedHmac)) {
        return null;
    }
    let payload;
    try {
        payload = JSON.parse(Buffer.from(payloadPart, 'base64url').toString('utf8'));
    } catch {
        return null;
    }
    if (
        payload == null
        || typeof payload[PAYLOAD_USERNAME_KEY] !== 'string'
        || typeof payload[PAYLOAD_EXPIRY_KEY] !== 'number'
        || typeof payload[PAYLOAD_FINGERPRINT_KEY] !== 'string'
    ) {
        return null;
    }
    if (payload[PAYLOAD_EXPIRY_KEY] <= Date.now()) {
        return null;
    }
    return {
        username: payload[PAYLOAD_USERNAME_KEY],
        passwordFingerprint: payload[PAYLOAD_FINGERPRINT_KEY],
    };
}

function buildSetCookie(value, maxAgeSeconds) {
    const parts = [
        `${COOKIE_NAME}=${value}`,
        'HttpOnly',
        `Path=${COOKIE_PATH}`,
        `SameSite=${COOKIE_SAME_SITE}`,
        `Max-Age=${maxAgeSeconds}`,
    ];
    if (process.env.NODE_ENV === NODE_ENV_PRODUCTION) {
        parts.push('Secure');
    }
    return parts.join('; ');
}

function attachSessionCookie(res, username, passwordHash) {
    res.setHeader(
        'Set-Cookie',
        buildSetCookie(createSessionToken(username, passwordHash), SESSION_TTL_MS / 1000),
    );
}

function clearSessionCookie(res) {
    res.setHeader('Set-Cookie', buildSetCookie('', 0));
}

async function requireAdminSession(req, res, next) {
    if (!isAdminAuthConfigured()) {
        res.status(HTTP_SERVICE_UNAVAILABLE).json({ error: ERROR_NOT_CONFIGURED });
        return;
    }
    const session = verifySessionToken(readSessionToken(req));
    if (session == null) {
        res.status(HTTP_UNAUTHORIZED).json({ error: 'Unauthorized' });
        return;
    }
    try {
        const user = await findUserByUsername(session.username);
        if (user == null) {
            res.status(HTTP_UNAUTHORIZED).json({ error: 'Unauthorized' });
            return;
        }
        if (!secretsMatch(session.passwordFingerprint, passwordFingerprint(user.password_hash))) {
            res.status(HTTP_UNAUTHORIZED).json({ error: 'Unauthorized' });
            return;
        }
        req.adminUsername = user.username;
        next();
    } catch (error) {
        next(error);
    }
}

module.exports = {
    COOKIE_NAME,
    SESSION_TTL_MS,
    isAdminAuthConfigured,
    attachSessionCookie,
    clearSessionCookie,
    requireAdminSession,
};
