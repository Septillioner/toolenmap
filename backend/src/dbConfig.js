function readEnvTrimmed(key) {
    const value = process.env[key];
    return typeof value === 'string' ? value.trim() : '';
}

function resolveDatabaseUrl() {
    const databaseUrl = readEnvTrimmed('DATABASE_URL');
    if (databaseUrl !== '') {
        return databaseUrl;
    }

    const user = readEnvTrimmed('POSTGRES_USER');
    const password = readEnvTrimmed('POSTGRES_PASSWORD');
    const host = readEnvTrimmed('POSTGRES_HOST');
    const port = readEnvTrimmed('POSTGRES_PORT');
    const database = readEnvTrimmed('POSTGRES_DB');

    if (user === '' || password === '' || host === '' || port === '' || database === '') {
        throw new Error(
            'Database is not configured. Set DATABASE_URL or POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_HOST, POSTGRES_PORT, and POSTGRES_DB.'
        );
    }

    return `postgresql://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:${port}/${database}`;
}

module.exports = {
    resolveDatabaseUrl,
};
