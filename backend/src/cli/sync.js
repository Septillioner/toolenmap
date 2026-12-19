#!/usr/bin/env node

const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '../../.env') });
dotenv.config({ path: path.join(__dirname, '../../../.env') });

const { ALL_GROUPS } = require('../ingestion/groups');
const { syncAllGroups, syncGroup } = require('../ingestion/syncService');
const { destroy } = require('../db');

const SEPARATOR_WIDTH = 60;
const SEPARATOR_LINE = '='.repeat(SEPARATOR_WIDTH);

async function main() {
    const args = process.argv.slice(2);
    const targetGroup = args.find((arg) => !arg.startsWith('--'));

    console.log('Celestrak TLE Ingestion Started\n');

    try {
        if (targetGroup) {
            console.log(`Target group: ${targetGroup}\n`);
            const result = await syncGroup(targetGroup);
            console.log(`Completed group ${result.groupName} (${result.category}): ${result.satelliteCount} satellites [${result.status}]`);
        } else {
            console.log(`Total groups to process: ${ALL_GROUPS.length}\n`);
            const summary = await syncAllGroups();

            console.log('\n' + SEPARATOR_LINE);
            console.log('SUMMARY REPORT');
            console.log(SEPARATOR_LINE);
            console.log(`Started: ${summary.startedAt}`);
            console.log(`Finished: ${summary.finishedAt}`);
            console.log(`Duration: ${(summary.durationMs / 1000).toFixed(2)}s`);
            console.log(`Successful groups: ${summary.successCount}/${summary.totalGroups}`);
            console.log(`Failed groups: ${summary.errorCount}/${summary.totalGroups}`);
            console.log(`Total satellites updated: ${summary.totalSatellites}`);
            console.log(SEPARATOR_LINE);

            if (summary.errorCount > 0) {
                console.error('\nFailed group details:');
                for (const item of summary.failedGroups) {
                    console.error(`\n--- Group: ${item.group} ---`);
                    console.error(item.error);
                }
                process.exitCode = 1;
            }
        }
    } catch (error) {
        console.error('Ingestion fatal error:', error.message);
        process.exitCode = 1;
    } finally {
        await destroy().catch((destroyError) => {
            console.error('Failed to close database pool:', destroyError.message);
        });
    }
}

main();
