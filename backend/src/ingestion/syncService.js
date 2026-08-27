const { knex } = require('../db');
const { ALL_GROUPS, getGroupCategory } = require('./groups');
const { parseTLEText } = require('./tleParser');
const {
    fetchGroupTle,
    sleep,
    getCelestrakGroupUrl,
    DEFAULT_DELAY_BETWEEN_REQUESTS_MS,
    HTTP_METHOD_GET,
    FORMAT_TLE,
    MAX_ERROR_SNIPPET_LENGTH,
} = require('./celestrakClient');

const BATCH_CHUNK_SIZE = 100;
const SYNC_STATUS_SUCCESS = 'success';
const SYNC_STATUS_EMPTY = 'empty';
const SYNC_STATUS_ERROR = 'error';

let syncRunning = false;
let currentSyncProgress = null;
let lastSyncSummary = null;

function isSyncRunning() {
    return syncRunning;
}

function getCurrentSyncProgress() {
    return currentSyncProgress;
}

function getLastSyncSummary() {
    return lastSyncSummary;
}

async function upsertCategory(trx, categoryName) {
    const query = `
        INSERT INTO categories (name)
        VALUES (?)
        ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
        RETURNING id;
    `;
    const result = await trx.raw(query, [categoryName]);
    return result.rows[0].id;
}

async function upsertGroup(trx, groupName, categoryId) {
    const query = `
        INSERT INTO groups (name, category_id, last_updated)
        VALUES (?, ?, NOW())
        ON CONFLICT (name) DO UPDATE SET
            last_updated = NOW(),
            category_id = EXCLUDED.category_id
        RETURNING id;
    `;
    const result = await trx.raw(query, [groupName, categoryId]);
    return result.rows[0].id;
}

async function upsertSatellite(trx, satellite, groupId, groupName) {
    const query = `
        INSERT INTO satellites (
            group_id, group_name, catalog_number, name, classification, intl_designator,
            epoch_year, epoch_day, epoch_date, mean_motion_dot, mean_motion_ddot,
            bstar, ephemeris_type, element_number, inclination, right_ascension,
            eccentricity, arg_of_perigee, mean_anomaly, mean_motion, rev_number,
            line1, line2, updated_at
        ) VALUES (
            ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
            ?, ?, NOW()
        )
        ON CONFLICT (catalog_number, group_name) DO UPDATE SET
            name = EXCLUDED.name,
            classification = EXCLUDED.classification,
            intl_designator = EXCLUDED.intl_designator,
            epoch_year = EXCLUDED.epoch_year,
            epoch_day = EXCLUDED.epoch_day,
            epoch_date = EXCLUDED.epoch_date,
            mean_motion_dot = EXCLUDED.mean_motion_dot,
            mean_motion_ddot = EXCLUDED.mean_motion_ddot,
            bstar = EXCLUDED.bstar,
            ephemeris_type = EXCLUDED.ephemeris_type,
            element_number = EXCLUDED.element_number,
            inclination = EXCLUDED.inclination,
            right_ascension = EXCLUDED.right_ascension,
            eccentricity = EXCLUDED.eccentricity,
            arg_of_perigee = EXCLUDED.arg_of_perigee,
            mean_anomaly = EXCLUDED.mean_anomaly,
            mean_motion = EXCLUDED.mean_motion,
            rev_number = EXCLUDED.rev_number,
            line1 = EXCLUDED.line1,
            line2 = EXCLUDED.line2,
            updated_at = NOW();
    `;

    await trx.raw(query, [
        groupId,
        groupName,
        satellite.catalogNumber,
        satellite.name,
        satellite.classification,
        satellite.intlDesignator,
        satellite.epochYear,
        satellite.epochDay,
        satellite.epochDate,
        satellite.meanMotionDot,
        satellite.meanMotionDdot,
        satellite.bstar,
        satellite.ephemerisType,
        satellite.elementNumber,
        satellite.inclination,
        satellite.rightAscension,
        satellite.eccentricity,
        satellite.argOfPerigee,
        satellite.meanAnomaly,
        satellite.meanMotion,
        satellite.revNumber,
        satellite.line1,
        satellite.line2,
    ]);
}

async function updateGroupSatelliteCount(trx, groupId, groupName) {
    const query = `
        UPDATE groups
        SET satellite_count = (
            SELECT COUNT(*)::INT FROM satellites WHERE group_name = ?
        )
        WHERE id = ?;
    `;
    await trx.raw(query, [groupName, groupId]);
}

async function recordSyncHistory(groupName, count, status, errorMessage = null) {
    const query = `
        INSERT INTO sync_history (group_name, satellites_count, status, error_message)
        VALUES (?, ?, ?, ?);
    `;
    await knex.raw(query, [groupName, count, status, errorMessage]);
}

async function syncGroup(groupName) {
    const requestUrl = getCelestrakGroupUrl(groupName, FORMAT_TLE);

    try {
        const tleText = await fetchGroupTle(groupName);
        const satellites = parseTLEText(tleText);

        if (satellites.length === 0) {
            const requestHeader = `Request: ${HTTP_METHOD_GET} ${requestUrl}\nParameters: GROUP=${groupName}, FORMAT=${FORMAT_TLE}`;
            let emptyReason = `No valid TLE satellite records found in Celestrak response for group "${groupName}"\n${requestHeader}`;

            if (!tleText || tleText.trim() === '') {
                emptyReason = `Celestrak returned an empty payload for group "${groupName}"\n${requestHeader}`;
            } else if (tleText.includes('<html') || tleText.includes('<!DOCTYPE') || tleText.includes('<title>')) {
                const preview = tleText.trim().slice(0, MAX_ERROR_SNIPPET_LENGTH);
                emptyReason = `Celestrak returned an HTML error/maintenance page instead of raw TLE data for group "${groupName}"\n${requestHeader}\nResponse: ${preview}`;
            } else if (/No GP data found/i.test(tleText)) {
                const preview = tleText.trim().slice(0, MAX_ERROR_SNIPPET_LENGTH);
                emptyReason = `Celestrak reported: No GP data found for group "${groupName}"\n${requestHeader}\nResponse: ${preview}`;
            }

            await recordSyncHistory(groupName, 0, SYNC_STATUS_EMPTY, emptyReason);
            return {
                groupName,
                category: getGroupCategory(groupName),
                satelliteCount: 0,
                status: SYNC_STATUS_EMPTY,
                reason: emptyReason,
                url: requestUrl,
            };
        }

        const category = getGroupCategory(groupName);

        await knex.transaction(async (trx) => {
            const categoryId = await upsertCategory(trx, category);
            const groupId = await upsertGroup(trx, groupName, categoryId);

            for (let i = 0; i < satellites.length; i += BATCH_CHUNK_SIZE) {
                const chunk = satellites.slice(i, i + BATCH_CHUNK_SIZE);
                for (const satellite of chunk) {
                    await upsertSatellite(trx, satellite, groupId, groupName);
                }
            }

            await updateGroupSatelliteCount(trx, groupId, groupName);
        });

        await recordSyncHistory(groupName, satellites.length, SYNC_STATUS_SUCCESS);

        return {
            groupName,
            category,
            satelliteCount: satellites.length,
            status: SYNC_STATUS_SUCCESS,
            url: requestUrl,
        };
    } catch (error) {
        await recordSyncHistory(groupName, 0, SYNC_STATUS_ERROR, error.message).catch(() => {});
        throw error;
    }
}

async function syncAllGroups(options = {}) {
    if (syncRunning) {
        throw new Error('Sync is already running');
    }

    const targetGroups = Array.isArray(options.groups) && options.groups.length > 0
        ? options.groups
        : ALL_GROUPS;

    const delayMs = typeof options.delayMs === 'number'
        ? options.delayMs
        : DEFAULT_DELAY_BETWEEN_REQUESTS_MS;

    syncRunning = true;
    const startedAt = new Date();
    let successCount = 0;
    let errorCount = 0;
    let totalSatellites = 0;
    const failedGroups = [];

    currentSyncProgress = {
        startedAt: startedAt.toISOString(),
        totalGroups: targetGroups.length,
        processedGroups: 0,
        currentGroup: null,
        successCount: 0,
        errorCount: 0,
        totalSatellites: 0,
        failedGroups: [],
    };

    try {
        for (let i = 0; i < targetGroups.length; i++) {
            const groupName = targetGroups[i];
            currentSyncProgress.currentGroup = groupName;

            try {
                const result = await syncGroup(groupName);
                totalSatellites += result.satelliteCount;
                successCount++;
            } catch (error) {
                errorCount++;
                const failedEntry = {
                    group: groupName,
                    error: error.message || String(error),
                    url: error.url || getCelestrakGroupUrl(groupName, FORMAT_TLE),
                    method: error.method || HTTP_METHOD_GET,
                    status: error.status || null,
                    timestamp: new Date().toISOString(),
                };
                failedGroups.push(failedEntry);
                currentSyncProgress.failedGroups = [...failedGroups];
            }

            currentSyncProgress.processedGroups = i + 1;
            currentSyncProgress.successCount = successCount;
            currentSyncProgress.errorCount = errorCount;
            currentSyncProgress.totalSatellites = totalSatellites;

            if (i < targetGroups.length - 1 && delayMs > 0) {
                await sleep(delayMs);
            }
        }
    } finally {
        syncRunning = false;
        const finishedAt = new Date();
        lastSyncSummary = {
            startedAt: startedAt.toISOString(),
            finishedAt: finishedAt.toISOString(),
            durationMs: finishedAt.getTime() - startedAt.getTime(),
            totalGroups: targetGroups.length,
            successCount,
            errorCount,
            totalSatellites,
            failedGroups,
        };
        currentSyncProgress = null;
    }

    return lastSyncSummary;
}

module.exports = {
    isSyncRunning,
    getCurrentSyncProgress,
    getLastSyncSummary,
    syncGroup,
    syncAllGroups,
};
