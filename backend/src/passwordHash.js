const crypto = require('crypto');

const HASH_PREFIX = 'scrypt';
const HASH_SEPARATOR = '$';
const SALT_BYTES = 16;
const KEY_LENGTH = 64;
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

function hashPassword(password) {
    const salt = crypto.randomBytes(SALT_BYTES);
    const derived = crypto.scryptSync(password, salt, KEY_LENGTH, SCRYPT_OPTIONS);
    return [HASH_PREFIX, salt.toString('hex'), derived.toString('hex')].join(HASH_SEPARATOR);
}

const DUMMY_VERIFY_HASH = hashPassword('toolenmap-dummy-password');

function verifyPassword(password, storedHash) {
    if (typeof storedHash !== 'string' || storedHash === '') {
        return false;
    }
    const parts = storedHash.split(HASH_SEPARATOR);
    if (parts.length !== 3 || parts[0] !== HASH_PREFIX) {
        return false;
    }
    const salt = Buffer.from(parts[1], 'hex');
    const expected = Buffer.from(parts[2], 'hex');
    if (salt.length !== SALT_BYTES || expected.length !== KEY_LENGTH) {
        return false;
    }
    const derived = crypto.scryptSync(password, salt, KEY_LENGTH, SCRYPT_OPTIONS);
    return crypto.timingSafeEqual(derived, expected);
}

function verifyPasswordOrDummy(password, storedHash) {
    if (storedHash == null) {
        verifyPassword(password, DUMMY_VERIFY_HASH);
        return false;
    }
    return verifyPassword(password, storedHash);
}

module.exports = {
    hashPassword,
    verifyPassword,
    verifyPasswordOrDummy,
};
