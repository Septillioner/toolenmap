const assert = require('node:assert/strict');
const { test } = require('node:test');
const { seed } = require('../seeds/001_admin_user');
const { verifyPassword } = require('../src/passwordHash');

function mockDatabase(existing) {
    const inserted = [];
    const lookedUp = [];
    function knex(table) {
        assert.equal(table, 'users');
        return {
            where(filter) {
                lookedUp.push(filter);
                return { first: async () => existing };
            },
            async insert(row) {
                inserted.push(row);
            },
        };
    }
    return { knex, inserted, lookedUp };
}

async function withCredentials(username, password, run) {
    const originalUser = process.env.ADMIN_USER;
    const originalPassword = process.env.ADMIN_PASSWORD;
    try {
        if (username === undefined) delete process.env.ADMIN_USER;
        else process.env.ADMIN_USER = username;
        if (password === undefined) delete process.env.ADMIN_PASSWORD;
        else process.env.ADMIN_PASSWORD = password;
        await run();
    } finally {
        if (originalUser === undefined) delete process.env.ADMIN_USER;
        else process.env.ADMIN_USER = originalUser;
        if (originalPassword === undefined) delete process.env.ADMIN_PASSWORD;
        else process.env.ADMIN_PASSWORD = originalPassword;
    }
}

test('does not create a default account when either credential is missing', async () => {
    for (const [username, password] of [[undefined, undefined], ['operator', ''], ['', 'a-long-test-password']]) {
        await withCredentials(username, password, async () => {
            const db = mockDatabase();
            await seed(db.knex);
            assert.equal(db.inserted.length, 0);
            assert.equal(db.lookedUp.length, 0);
        });
    }
});

test('creates the configured account with a verifiable hash and preserves password whitespace', async () => {
    await withCredentials(' operator ', '  a-long-test-password  ', async () => {
        const db = mockDatabase();
        await seed(db.knex);
        assert.deepEqual(db.lookedUp, [{ username: 'operator' }]);
        assert.equal(db.inserted.length, 1);
        const account = db.inserted[0];
        assert.equal(account.username, 'operator');
        assert.notEqual(account.password_hash, process.env.ADMIN_PASSWORD);
        assert.equal(verifyPassword(process.env.ADMIN_PASSWORD, account.password_hash), true);
    });
});

test('does not replace an existing account or rotated password', async () => {
    await withCredentials('operator', 'short', async () => {
        const db = mockDatabase({ username: 'operator', password_hash: 'existing-hash' });
        await seed(db.knex);
        assert.equal(db.inserted.length, 0);
    });
});

test('rejects an initial password outside the configured policy', async () => {
    for (const password of ['short', 'x'.repeat(257)]) {
        await withCredentials('operator', password, async () => {
            const db = mockDatabase();
            await assert.rejects(seed(db.knex), /ADMIN_PASSWORD/);
            assert.equal(db.inserted.length, 0);
        });
    }
});
