const PASSWORD_MIN_LENGTH = 12;
// Upper bound exists because scrypt cost scales with input size; an unbounded
// body would let an authenticated operator turn one request into a CPU stall.
const PASSWORD_MAX_LENGTH = 256;

const POLICY_ERROR_TOO_SHORT = `New password must be at least ${PASSWORD_MIN_LENGTH} characters long`;
const POLICY_ERROR_TOO_LONG = `New password must be at most ${PASSWORD_MAX_LENGTH} characters long`;
const POLICY_ERROR_UNCHANGED = 'New password must be different from the current password';

function validateNewPassword(newPassword, currentPassword) {
    if (newPassword.length < PASSWORD_MIN_LENGTH) {
        return POLICY_ERROR_TOO_SHORT;
    }
    if (newPassword.length > PASSWORD_MAX_LENGTH) {
        return POLICY_ERROR_TOO_LONG;
    }
    if (newPassword === currentPassword) {
        return POLICY_ERROR_UNCHANGED;
    }
    return null;
}

module.exports = {
    PASSWORD_MIN_LENGTH,
    PASSWORD_MAX_LENGTH,
    validateNewPassword,
};
