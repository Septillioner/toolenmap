const { knex } = require('../db');
const { fetchHygCatalogCsv, getHygCatalogUrl } = require('./hygCatalogClient');
const { forEachCsvRecord } = require('./hygCsvParser');

const BATCH_CHUNK_SIZE = 1000;
const ERROR_ALREADY_RUNNING = 'Star catalog sync is already running';
const CATALOG_META_ROW_ID = 1;
// HYG v4.4 publishes 119,614 rows. A run that produces far fewer means the
// upstream file changed shape, so the prune step must not run against it.
const MIN_EXPECTED_STARS = 100_000;
const SEARCH_TEXT_SEPARATOR = ' ';

// Sol is row id 0 with distance 0. The scene draws the real Sun from the
// ephemeris, so it must not also appear as a catalog star at the origin.
const SOL_STAR_ID = 0;

let syncRunning = false;
let currentProgress = null;
let lastSummary = null;
let lastError = null;

function isStarSyncRunning() {
    return syncRunning;
}

function getCurrentStarProgress() {
    return currentProgress;
}

function getLastStarSummary() {
    return lastSummary;
}

function getLastStarError() {
    return lastError;
}

function toNumberOrNull(value) {
    if (typeof value !== 'string' || value.trim() === '') {
        return null;
    }
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
}

function toIntegerOrNull(value) {
    const parsed = toNumberOrNull(value);
    return parsed === null ? null : Math.trunc(parsed);
}

function toTextOrNull(value) {
    if (typeof value !== 'string') {
        return null;
    }
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
}

/**
 * Everything a user might type for this star, lowercased into one column so the
 * search endpoint is a single ILIKE. Catalog numbers are indexed both bare and
 * prefixed ("hip 32349" and "32349") because people type them either way.
 */
function buildSearchText(star) {
    const tokens = [
        star.proper_name,
        star.bayer_flamsteed,
        star.gliese,
        star.constellation,
        star.bayer && star.constellation ? `${star.bayer} ${star.constellation}` : null,
        star.flamsteed && star.constellation ? `${star.flamsteed} ${star.constellation}` : null,
        star.hip === null ? null : `hip ${star.hip}`,
        star.hip === null ? null : String(star.hip),
        star.hd === null ? null : `hd ${star.hd}`,
        star.hd === null ? null : String(star.hd),
        star.hr === null ? null : `hr ${star.hr}`,
    ];

    return tokens
        .filter((token) => token !== null && token !== '')
        .join(SEARCH_TEXT_SEPARATOR)
        .toLowerCase();
}

function mapStarRecord(readField) {
    const starId = toIntegerOrNull(readField('id'));
    const raRad = toNumberOrNull(readField('rarad'));
    const decRad = toNumberOrNull(readField('decrad'));
    const magnitude = toNumberOrNull(readField('mag'));

    if (starId === null || starId === SOL_STAR_ID) {
        return null;
    }
    if (raRad === null || decRad === null || magnitude === null) {
        return null;
    }

    const star = {
        star_id: starId,
        hip: toIntegerOrNull(readField('hip')),
        hd: toIntegerOrNull(readField('hd')),
        hr: toIntegerOrNull(readField('hr')),
        gliese: toTextOrNull(readField('gl')),
        bayer_flamsteed: toTextOrNull(readField('bf')),
        proper_name: toTextOrNull(readField('proper')),
        bayer: toTextOrNull(readField('bayer')),
        flamsteed: toIntegerOrNull(readField('flam')),
        constellation: toTextOrNull(readField('con')),
        ra_j2000_rad: raRad,
        dec_j2000_rad: decRad,
        pm_ra_rad_per_year: toNumberOrNull(readField('pmrarad')) ?? 0,
        pm_dec_rad_per_year: toNumberOrNull(readField('pmdecrad')) ?? 0,
        magnitude,
        color_index: toNumberOrNull(readField('ci')),
        spectral_type: toTextOrNull(readField('spect')),
        distance_parsec: toNumberOrNull(readField('dist')),
    };

    star.search_text = buildSearchText(star);
    return star;
}

function parseStarRows(csvText, onProgress) {
    const rows = [];
    let skippedRecords = 0;

    forEachCsvRecord(csvText, (readField) => {
        const mapped = mapStarRecord(readField);
        if (mapped === null) {
            skippedRecords += 1;
            return;
        }
        rows.push(mapped);
        if (onProgress && rows.length % BATCH_CHUNK_SIZE === 0) {
            onProgress(rows.length);
        }
    });

    return { rows, skippedRecords };
}

async function upsertStarChunk(trx, rows, syncedAt) {
    await trx('stars')
        .insert(rows.map((row) => ({ ...row, synced_at: syncedAt })))
        .onConflict('star_id')
        .merge();
}

/** Rows the pinned release no longer contains are stale by their synced_at. */
async function deleteStaleStars(trx, syncedAt) {
    return trx('stars').where('synced_at', '<', syncedAt).del();
}

async function writeCatalogMeta(trx, meta) {
    await trx('star_catalog_meta')
        .insert({ id: CATALOG_META_ROW_ID, ...meta })
        .onConflict('id')
        .merge();
}

async function readStarCatalogStats() {
    const [countRow, metaRow] = await Promise.all([
        knex('stars').count({ count: '*' }).max({ last_synced_at: 'synced_at' }).first(),
        knex('star_catalog_meta').where({ id: CATALOG_META_ROW_ID }).first(),
    ]);

    return {
        count: Number(countRow?.count ?? 0),
        lastSyncedAt: countRow?.last_synced_at
            ? new Date(countRow.last_synced_at).toISOString()
            : null,
        catalogVersion: metaRow?.catalog_version ?? null,
        sourceChecksum: metaRow?.source_checksum ?? null,
        dataLicense: metaRow?.data_license ?? null,
        completedAt: metaRow?.completed_at ? new Date(metaRow.completed_at).toISOString() : null,
    };
}

async function syncStars(options = {}) {
    if (syncRunning) {
        throw new Error(ERROR_ALREADY_RUNNING);
    }

    syncRunning = true;
    lastError = null;
    const startedAt = new Date();
    const syncedAt = startedAt.toISOString();

    currentProgress = {
        startedAt: syncedAt,
        parsedRecords: 0,
        upsertedRecords: 0,
        skippedRecords: 0,
        deletedRecords: 0,
    };

    try {
        const catalog = await fetchHygCatalogCsv(options);

        const { rows, skippedRecords } = parseStarRows(catalog.csv, (parsedRecords) => {
            currentProgress = { ...currentProgress, parsedRecords };
        });
        currentProgress = { ...currentProgress, parsedRecords: rows.length, skippedRecords };

        if (rows.length < MIN_EXPECTED_STARS) {
            throw new Error(
                `HYG parse produced only ${rows.length} usable stars (expected at least ${MIN_EXPECTED_STARS})`,
            );
        }

        let deletedRecords = 0;
        await knex.transaction(async (trx) => {
            for (let i = 0; i < rows.length; i += BATCH_CHUNK_SIZE) {
                await upsertStarChunk(trx, rows.slice(i, i + BATCH_CHUNK_SIZE), syncedAt);
                currentProgress = {
                    ...currentProgress,
                    upsertedRecords: Math.min(i + BATCH_CHUNK_SIZE, rows.length),
                };
            }

            deletedRecords = await deleteStaleStars(trx, syncedAt);

            await writeCatalogMeta(trx, {
                catalog_version: catalog.catalogVersion,
                source_url: catalog.url,
                source_checksum: catalog.checksum,
                star_count: rows.length,
                data_license: catalog.dataLicense,
                completed_at: new Date().toISOString(),
            });
        });

        const finishedAt = new Date();
        lastSummary = {
            startedAt: syncedAt,
            finishedAt: finishedAt.toISOString(),
            durationMs: finishedAt.getTime() - startedAt.getTime(),
            catalogVersion: catalog.catalogVersion,
            checksum: catalog.checksum,
            archiveBytes: catalog.archiveBytes,
            upsertedRecords: rows.length,
            skippedRecords,
            deletedRecords,
            dataLicense: catalog.dataLicense,
            attribution: catalog.attribution,
            url: catalog.url,
        };

        return lastSummary;
    } catch (error) {
        lastError = {
            message: error.message,
            url: error.url || getHygCatalogUrl(),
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
    CATALOG_META_ROW_ID,
    isStarSyncRunning,
    getCurrentStarProgress,
    getLastStarSummary,
    getLastStarError,
    readStarCatalogStats,
    syncStars,
};
