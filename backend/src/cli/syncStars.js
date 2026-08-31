#!/usr/bin/env node

const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '../../.env') });
dotenv.config({ path: path.join(__dirname, '../../../.env') });

const { syncStars } = require('../ingestion/starSyncService');
const { destroy } = require('../db');

const SEPARATOR_WIDTH = 60;
const SEPARATOR_LINE = '='.repeat(SEPARATOR_WIDTH);
const MS_PER_SECOND = 1000;
const BYTES_PER_MEGABYTE = 1024 * 1024;

async function main() {
    console.log('HYG Star Catalog Ingestion Started\n');

    try {
        const summary = await syncStars();

        console.log(SEPARATOR_LINE);
        console.log('SUMMARY REPORT');
        console.log(SEPARATOR_LINE);
        console.log(`Catalog: ${summary.catalogVersion}`);
        console.log(`Source: ${summary.url}`);
        console.log(`Checksum: ${summary.checksum}`);
        console.log(`Archive: ${(summary.archiveBytes / BYTES_PER_MEGABYTE).toFixed(2)} MB`);
        console.log(`Started: ${summary.startedAt}`);
        console.log(`Finished: ${summary.finishedAt}`);
        console.log(`Duration: ${(summary.durationMs / MS_PER_SECOND).toFixed(2)}s`);
        console.log(`Upserted stars: ${summary.upsertedRecords}`);
        console.log(`Skipped (Sol or unusable astrometry): ${summary.skippedRecords}`);
        console.log(`Deleted stale rows: ${summary.deletedRecords}`);
        console.log(`License: ${summary.dataLicense} - ${summary.attribution}`);
        console.log(SEPARATOR_LINE);
    } catch (error) {
        console.error('Star catalog ingestion fatal error:', error.message);
        process.exitCode = 1;
    } finally {
        await destroy().catch((destroyError) => {
            console.error('Failed to close database pool:', destroyError.message);
        });
    }
}

main();
