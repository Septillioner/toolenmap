const { hashPassword } = require('../src/passwordHash');
const { validateNewPassword } = require('../src/passwordPolicy');

function readEnvTrimmed(key) {
    const value = process.env[key];
    return typeof value === 'string' ? value.trim() : '';
}

exports.seed = async function seed(knex) {
    const username = readEnvTrimmed('ADMIN_USER');
    const password = process.env.ADMIN_PASSWORD;

    if (username === '' || typeof password !== 'string' || password === '') {
        console.log('Skipping users seed: set ADMIN_USER and ADMIN_PASSWORD to create the first admin.');
        return;
    }

    const existing = await knex('users').where({ username }).first();
    if (existing) {
        console.log(`Users seed: "${username}" already exists, leaving password unchanged.`);
        return;
    }

    const policyError = validateNewPassword(password, '');
    if (policyError) {
        throw new Error(`ADMIN_PASSWORD: ${policyError}`);
    }

    await knex('users').insert({
        username,
        password_hash: hashPassword(password),
    });
    console.log(`Users seed: created admin "${username}".`);
};
