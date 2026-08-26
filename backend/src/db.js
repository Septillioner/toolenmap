const { Pool } = require('pg');

const DEFAULT_POSTGRES_HOST = '127.0.0.1';
const DEFAULT_POSTGRES_PORT = 5432;
const DEFAULT_POSTGRES_USER = 'toolenmap';
const DEFAULT_POSTGRES_PASSWORD = 'toolenmap';
const DEFAULT_POSTGRES_DB = 'toolenmap';

function resolveDatabaseUrl() {
    if (process.env.DATABASE_URL) {
        return process.env.DATABASE_URL;
    }

    const user = process.env.POSTGRES_USER || DEFAULT_POSTGRES_USER;
    const password = process.env.POSTGRES_PASSWORD || DEFAULT_POSTGRES_PASSWORD;
    const host = process.env.POSTGRES_HOST || DEFAULT_POSTGRES_HOST;
    const port = process.env.POSTGRES_PORT || String(DEFAULT_POSTGRES_PORT);
    const database = process.env.POSTGRES_DB || DEFAULT_POSTGRES_DB;

    return `postgresql://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:${port}/${database}`;
}

const pool = new Pool({
    connectionString: resolveDatabaseUrl(),
});

pool.on('error', (error) => {
    console.error('Unexpected PostgreSQL pool error:', error);
});

async function query(sql, params = []) {
    return pool.query(sql, params);
}

module.exports = {
    pool,
    query,
};
