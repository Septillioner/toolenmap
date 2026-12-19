#!/usr/bin/env node

const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '../../.env') });
dotenv.config({ path: path.join(__dirname, '../../../.env') });

const { syncTransmitters } = require('../ingestion/transmitterSyncService');
const { destroy } = require('../db');

const SEPARATOR_WIDTH = 60;
const SEPARATOR_LINE = '='.repeat(SEPARATOR_WIDTH);
const MS_PER_SECOND = 1000;

async function main() {
    console.log('SatNOGS Transmitter Ingestion Started\n');

    try {
        const summary = await syncTransmitters();

        console.log(SEPARATOR_LINE);
        console.log('SUMMARY REPORT');
        console.log(SEPARATOR_LINE);
        console.log(`Source: ${summary.url}`);
        console.log(`Started: ${summary.startedAt}`);
        console.log(`Finished: ${summary.finishedAt}`);
        console.log(`Duration: ${(summary.durationMs / MS_PER_SECOND).toFixed(2)}s`);
        console.log(`Fetched records: ${summary.fetchedRecords}`);
        console.log(`Upserted transmitters: ${summary.upsertedRecords}`);
        console.log(`Skipped (missing uuid or sat_id): ${summary.skippedRecords}`);
        console.log(`Deleted stale rows: ${summary.deletedRecords}`);
        console.log(SEPARATOR_LINE);
    } catch (error) {
        console.error('Transmitter ingestion fatal error:', error.message);
        process.exitCode = 1;
    } finally {
        await destroy().catch((destroyError) => {
            console.error('Failed to close database pool:', destroyError.message);
        });
    }
}

main();
