const { knex } = require('./db');
const { verifyPasswordOrDummy } = require('./passwordHash');

async function findUserByUsername(username) {
    const row = await knex('users')
        .select('id', 'username', 'password_hash')
        .where({ username })
        .first();
    return row ?? null;
}

async function authenticateUser(username, password) {
    const user = await findUserByUsername(username);
    const passwordOk = verifyPasswordOrDummy(password, user?.password_hash ?? null);
    if (user == null || !passwordOk) {
        return null;
    }
    return { id: user.id, username: user.username, passwordHash: user.password_hash };
}

async function updateUserPasswordHash(username, passwordHash) {
    const affectedRows = await knex('users')
        .where({ username })
        .update({ password_hash: passwordHash });
    return affectedRows > 0;
}

module.exports = {
    findUserByUsername,
    authenticateUser,
    updateUserPasswordHash,
};
