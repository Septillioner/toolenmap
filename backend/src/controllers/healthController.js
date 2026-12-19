const { knex } = require('../db');

const MS_PER_HOUR = 3_600_000;
const DATABASE_OK = 'ok';
const DATABASE_DOWN = 'down';
const HTTP_OK = 200;
const HTTP_SERVICE_UNAVAILABLE = 503;

function toIsoOrNull(value) {
    if (value == null) {
        return null;
    }
    if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? null : value.toISOString();
    }
    if (typeof value === 'string' && value.trim() !== '') {
        const parsed = new Date(value);
        return Number.isNaN(parsed.getTime()) ? value : parsed.toISOString();
    }
    return null;
}

function ageHoursFromIso(isoValue) {
    if (isoValue == null) {
        return null;
    }
    const parsed = new Date(isoValue);
    if (Number.isNaN(parsed.getTime())) {
        return null;
    }
    return (Date.now() - parsed.getTime()) / MS_PER_HOUR;
}

async function readHealthPayload() {
    try {
        await knex.raw('SELECT 1');

        const satRow = await knex('satellites').max({ max_epoch: 'epoch_date' }).first();
        const countRow = await knex('satellites').countDistinct({ total: 'catalog_number' }).first();
        const groupRow = await knex('groups').max({ groups_last_updated: 'last_updated' }).first();
        const maxEpoch = toIsoOrNull(satRow?.max_epoch);
        const groupsLastUpdated = toIsoOrNull(groupRow?.groups_last_updated);
        const freshestIso = [maxEpoch, groupsLastUpdated]
            .filter(Boolean)
            .sort()
            .at(-1) ?? null;
        const satelliteCount = Number(countRow?.total ?? 0);

        return {
            statusCode: HTTP_OK,
            body: {
                ok: true,
                database: DATABASE_OK,
                satelliteCount,
                tle: {
                    maxEpoch,
                    groupsLastUpdated,
                    ageHours: ageHoursFromIso(freshestIso),
                },
            },
        };
    } catch (error) {
        console.error('Health check failed:', error.message);
        return {
            statusCode: HTTP_SERVICE_UNAVAILABLE,
            body: {
                ok: false,
                database: DATABASE_DOWN,
                satelliteCount: 0,
                tle: {
                    maxEpoch: null,
                    groupsLastUpdated: null,
                    ageHours: null,
                },
            },
        };
    }
}

exports.readHealthPayload = readHealthPayload;

exports.getHealth = async (req, res) => {
    const { statusCode, body } = await readHealthPayload();
    res.status(statusCode).json(body);
};
