const { knex } = require('../db');

const MS_PER_HOUR = 3_600_000;
const DATABASE_OK = 'ok';
const DATABASE_DOWN = 'down';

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

exports.getHealth = async (req, res) => {
    try {
        await knex.raw('SELECT 1');

        const satRow = await knex('satellites').max({ max_epoch: 'epoch_date' }).first();
        const groupRow = await knex('groups').max({ groups_last_updated: 'last_updated' }).first();
        const maxEpoch = toIsoOrNull(satRow?.max_epoch);
        const groupsLastUpdated = toIsoOrNull(groupRow?.groups_last_updated);
        const freshestIso = [maxEpoch, groupsLastUpdated]
            .filter(Boolean)
            .sort()
            .at(-1) ?? null;

        res.json({
            ok: true,
            database: DATABASE_OK,
            tle: {
                maxEpoch,
                groupsLastUpdated,
                ageHours: ageHoursFromIso(freshestIso),
            },
        });
    } catch (error) {
        console.error('Health check failed:', error.message);
        res.status(503).json({
            ok: false,
            database: DATABASE_DOWN,
            tle: {
                maxEpoch: null,
                groupsLastUpdated: null,
                ageHours: null,
            },
        });
    }
};
