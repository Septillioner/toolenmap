#!/usr/bin/env node

import fetch from 'node-fetch';
import { ALL_GROUPS, getGroupCategory } from './groups.js';
import { parseTLEText } from './tleParser.js';
import {
    createDatabase,
    insertCategory,
    insertOrUpdateGroup,
    insertSatellite,
    insertSyncHistory,
    updateGroupSatelliteCount
} from './database.js';

const CELESTRAK_BASE_URL = 'https://celestrak.org/NORAD/elements/gp.php';
const DELAY_BETWEEN_REQUESTS = 1000;

async function fetchGroupData(groupName) {
    const url = `${CELESTRAK_BASE_URL}?GROUP=${groupName}&FORMAT=tle`;

    try {
        console.log(`Fetching: ${groupName}...`);
        const response = await fetch(url);

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const text = await response.text();
        return text;
    } catch (error) {
        console.error(`Error fetching ${groupName}:`, error.message);
        throw error;
    }
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function processGroup(pool, groupName, satellites) {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        const category = getGroupCategory(groupName);
        const categoryId = await insertCategory(client, category);
        const groupId = await insertOrUpdateGroup(client, groupName, categoryId);

        for (const satellite of satellites) {
            await insertSatellite(client, satellite, groupId, groupName);
        }

        await updateGroupSatelliteCount(client, groupId, groupName);
        await insertSyncHistory(client, groupName, satellites.length, 'success');
        await client.query('COMMIT');
        return category;
    } catch (error) {
        try {
            await client.query('ROLLBACK');
        } catch (rollbackError) {
            console.error('Rollback failed:', rollbackError.message);
        }
        throw error;
    } finally {
        client.release();
    }
}

async function main() {
    console.log('Celestrak Database Generator Started (Flattened Mode)\n');
    console.log(`Total groups to process: ${ALL_GROUPS.length}\n`);

    const pool = await createDatabase();

    let successCount = 0;
    let errorCount = 0;
    let totalSatellites = 0;

    try {
        for (let i = 0; i < ALL_GROUPS.length; i++) {
            const groupName = ALL_GROUPS[i];

            try {
                const tleText = await fetchGroupData(groupName);
                const satellites = parseTLEText(tleText);

                if (satellites.length === 0) {
                    console.log(`No satellites found in ${groupName}`);
                    await insertSyncHistory(pool, groupName, 0, 'empty');
                    continue;
                }

                const category = await processGroup(pool, groupName, satellites);

                totalSatellites += satellites.length;
                successCount++;

                console.log(`${groupName} (${category}): ${satellites.length} satellites`);

                if (i < ALL_GROUPS.length - 1) {
                    await sleep(DELAY_BETWEEN_REQUESTS);
                }
            } catch (error) {
                errorCount++;
                await insertSyncHistory(pool, groupName, 0, 'error', error.message);
                console.error(`Failed to process ${groupName}:`, error.message);
            }
        }
    } catch (error) {
        console.error('Fatal error:', error);
        errorCount++;
    } finally {
        await pool.end();
    }

    console.log('\n' + '='.repeat(60));
    console.log('SUMMARY REPORT');
    console.log('='.repeat(60));
    console.log(`Successful groups: ${successCount}/${ALL_GROUPS.length}`);
    console.log(`Failed groups: ${errorCount}/${ALL_GROUPS.length}`);
    console.log(`Total satellites: ${totalSatellites} (denormalized)`);
    console.log('Database: PostgreSQL');
    console.log('='.repeat(60));
    console.log('\nDatabase generation completed!\n');

    // Non-zero so cron/systemd can alert on partial or total failure.
    if (errorCount > 0 || successCount === 0) {
        process.exitCode = 1;
    }
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
