// Mirrors backend/src/passwordPolicy.js for immediate feedback only.
// The server stays authoritative and re-validates every request.
export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 256;

export const PASSWORD_CHANGE_RATE_LIMIT_PER_MINUTE = 5;

export const PASSWORD_POLICY_RULES = [
    `At least ${PASSWORD_MIN_LENGTH} characters long`,
    `At most ${PASSWORD_MAX_LENGTH} characters long`,
    'Different from the current password',
];
