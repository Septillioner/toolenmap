const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config({ path: path.join(__dirname, '../.env') });

const { resolveDatabaseUrl } = require('./src/dbConfig');

const MIGRATIONS_DIRECTORY = path.join(__dirname, 'migrations');
const MIGRATIONS_TABLE_NAME = 'knex_migrations';
const SEEDS_DIRECTORY = path.join(__dirname, 'seeds');

module.exports = {
    client: 'pg',
    connection: resolveDatabaseUrl(),
    migrations: {
        directory: MIGRATIONS_DIRECTORY,
        tableName: MIGRATIONS_TABLE_NAME,
    },
    seeds: {
        directory: SEEDS_DIRECTORY,
    },
};
