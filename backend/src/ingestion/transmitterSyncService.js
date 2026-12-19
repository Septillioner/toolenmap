const { knex } = require('../db');
const { fetchAllTransmitters, getTransmittersUrl } = require('./satnogsClient');

const BATCH_CHUNK_SIZE = 200;
const ERROR_ALREADY_RUNNING = 'Transmitter sync is already running';

// Independent of the Celestrak TLE sync mutex: the two ingest paths hit different
// upstreams and different tables, so one must not block the other.
let syncRunning = false;
let currentProgress = null;
let lastSummary = null;
let lastError = null;

function isTransmitterSyncRunning() {
    return syncRunning;
}

function getCurrentTransmitterProgress() {
    return currentProgress;
}

function getLastTransmitterSummary() {
    return lastSummary;
}

function getLastTransmitterError() {
    return lastError;
}

function toIntegerOrNull(value) {
    if (value == null) {
        return null;
    }
    const parsed = Number(value);
    return Number.isFinite(parsed) ? Math.trunc(parsed) : null;
}

function toNumberOrNull(value) {
    if (value == null) {
        return null;
    }
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
}

function toBooleanOrNull(value) {
    return typeof value === 'boolean' ? value : null;
}

function toTextOrNull(value) {
    return typeof value === 'string' && value !== '' ? value : null;
}

function toJsonOrNull(value) {
    return value == null ? null : JSON.stringify(value);
}

function toTimestampOrNull(value) {
    if (typeof value !== 'string' || value === '') {
        return null;
    }
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function mapTransmitterRecord(record) {
    const uuid = toTextOrNull(record?.uuid);
    const satnogsSatId = toTextOrNull(record?.sat_id);
    if (uuid == null || satnogsSatId == null) {
        return null;
    }

    return {
        uuid,
        catalog_number: toIntegerOrNull(record.norad_cat_id),
        norad_follow_id: toIntegerOrNull(record.norad_follow_id),
        satnogs_sat_id: satnogsSatId,
        description: toTextOrNull(record.description),
        type: toTextOrNull(record.type),
        status: toTextOrNull(record.status),
        alive: toBooleanOrNull(record.alive),
        uplink_low: toIntegerOrNull(record.uplink_low),
        uplink_high: toIntegerOrNull(record.uplink_high),
        uplink_drift: toIntegerOrNull(record.uplink_drift),
        uplink_drifted: toIntegerOrNull(record.uplink_drifted),
        downlink_low: toIntegerOrNull(record.downlink_low),
        downlink_high: toIntegerOrNull(record.downlink_high),
        downlink_drift: toIntegerOrNull(record.downlink_drift),
        downlink_drifted: toIntegerOrNull(record.downlink_drifted),
        mode: toTextOrNull(record.mode),
        mode_id: toIntegerOrNull(record.mode_id),
        uplink_mode: toTextOrNull(record.uplink_mode),
        invert: toBooleanOrNull(record.invert),
        baud: toNumberOrNull(record.baud),
        service: toTextOrNull(record.service),
        citation: toTextOrNull(record.citation),
        iaru_coordination: toTextOrNull(record.iaru_coordination),
        iaru_coordination_url: toTextOrNull(record.iaru_coordination_url),
        itu_notification: toJsonOrNull(record.itu_notification),
        frequency_violation: toBooleanOrNull(record.frequency_violation),
        unconfirmed: toBooleanOrNull(record.unconfirmed),
        params: toJsonOrNull(record.params),
        source_updated_at: toTimestampOrNull(record.updated),
    };
}

async function upsertTransmitterChunk(trx, rows, syncedAt) {
    const payload = rows.map((row) => ({ ...row, synced_at: syncedAt }));

    await trx('transmitters')
        .insert(payload)
        .onConflict('uuid')
        .merge();
}

/**
 * Rows the upstream no longer publishes keep their older synced_at, so anything
 * left behind by this run is stale and gets dropped.
 */
async function deleteStaleTransmitters(trx, syncedAt) {
    return trx('transmitters').where('synced_at', '<', syncedAt).del();
}

async function readTransmitterStats() {
    const row = await knex('transmitters')
        .count({ count: '*' })
        .max({ last_synced_at: 'synced_at' })
        .max({ last_source_updated_at: 'source_updated_at' })
        .first();

    return {
        count: Number(row?.count ?? 0),
        lastSyncedAt: row?.last_synced_at ? new Date(row.last_synced_at).toISOString() : null,
        lastSourceUpdatedAt: row?.last_source_updated_at
            ? new Date(row.last_source_updated_at).toISOString()
            : null,
    };
}

async function syncTransmitters(options = {}) {
    if (syncRunning) {
        throw new Error(ERROR_ALREADY_RUNNING);
    }

    syncRunning = true;
    lastError = null;
    const startedAt = new Date();
    const syncedAt = startedAt.toISOString();

    currentProgress = {
        startedAt: syncedAt,
        fetchedRecords: 0,
        upsertedRecords: 0,
        skippedRecords: 0,
        deletedRecords: 0,
    };

    try {
        const records = await fetchAllTransmitters({
            ...options,
            onPage: ({ totalRecords }) => {
                currentProgress = { ...currentProgress, fetchedRecords: totalRecords };
            },
        });

        const rows = [];
        let skippedRecords = 0;
        for (const record of records) {
            const mapped = mapTransmitterRecord(record);
            if (mapped == null) {
                skippedRecords += 1;
                continue;
            }
            rows.push(mapped);
        }

        let deletedRecords = 0;
        await knex.transaction(async (trx) => {
            for (let i = 0; i < rows.length; i += BATCH_CHUNK_SIZE) {
                await upsertTransmitterChunk(trx, rows.slice(i, i + BATCH_CHUNK_SIZE), syncedAt);
            }

            // Only prune when the fetch actually returned data: an empty upstream
            // response must not wipe a good catalog.
            if (rows.length > 0) {
                deletedRecords = await deleteStaleTransmitters(trx, syncedAt);
            }
        });

        const finishedAt = new Date();
        lastSummary = {
            startedAt: syncedAt,
            finishedAt: finishedAt.toISOString(),
            durationMs: finishedAt.getTime() - startedAt.getTime(),
            fetchedRecords: records.length,
            upsertedRecords: rows.length,
            skippedRecords,
            deletedRecords,
            url: getTransmittersUrl(),
        };

        return lastSummary;
    } catch (error) {
        lastError = {
            message: error.message,
            url: error.url || getTransmittersUrl(),
            status: error.status || null,
            timestamp: new Date().toISOString(),
        };
        throw error;
    } finally {
        syncRunning = false;
        currentProgress = null;
    }
}

module.exports = {
    ERROR_ALREADY_RUNNING,
    isTransmitterSyncRunning,
    getCurrentTransmitterProgress,
    getLastTransmitterSummary,
    getLastTransmitterError,
    readTransmitterStats,
    syncTransmitters,
};
