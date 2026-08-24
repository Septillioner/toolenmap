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
const DELAY_BETWEEN_REQUESTS = 1000; // 1 saniye bekleme

async function fetchGroupData(groupName) {
    const url = `${CELESTRAK_BASE_URL}?GROUP=${groupName}&FORMAT=tle`;

    try {
        console.log(`📡 Fetching: ${groupName}...`);
        const response = await fetch(url);

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const text = await response.text();
        return text;
    } catch (error) {
        console.error(`❌ Error fetching ${groupName}:`, error.message);
        throw error;
    }
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function main() {
    console.log('🚀 Celestrak Database Generator Started (Flattened Mode)\n');
    console.log(`📊 Total groups to process: ${ALL_GROUPS.length}\n`);

    // Veritabanını oluştur
    const db = createDatabase();

    let successCount = 0;
    let errorCount = 0;
    let totalSatellites = 0;

    try {
        // Transaction başlat
        const processGroupMeta = db.transaction((groupName) => {
            const category = getGroupCategory(groupName);
            const categoryId = insertCategory(db, category);
            const groupId = insertOrUpdateGroup(db, groupName, categoryId);
            return { groupId, category };
        });

        const processSatellites = db.transaction((sats, groupId, groupName) => {
            for (const satellite of sats) {
                insertSatellite(db, satellite, groupId, groupName);
            }
        });

        for (let i = 0; i < ALL_GROUPS.length; i++) {
            const groupName = ALL_GROUPS[i];

            try {
                // TLE verilerini çek
                const tleText = await fetchGroupData(groupName);

                // TLE'leri parse et
                const satellites = parseTLEText(tleText);

                if (satellites.length === 0) {
                    console.log(`⚠️  No satellites found in ${groupName}`);
                    insertSyncHistory(db, groupName, 0, 'empty');
                    continue;
                }

                // Grup ve kategori bilgilerini ekle
                const { groupId, category } = processGroupMeta(groupName);

                // Uyduları ekle
                processSatellites(satellites, groupId, groupName);

                // Grup istatistiğini güncelle
                updateGroupSatelliteCount(db, groupId, groupName);

                // Sync geçmişini kaydet
                insertSyncHistory(db, groupName, satellites.length, 'success');

                totalSatellites += satellites.length;
                successCount++;

                console.log(`✅ ${groupName} (${category}): ${satellites.length} satellites`);

                if (i < ALL_GROUPS.length - 1) {
                    await sleep(DELAY_BETWEEN_REQUESTS);
                }

            } catch (error) {
                errorCount++;
                insertSyncHistory(db, groupName, 0, 'error', error.message);
                console.error(`❌ Failed to process ${groupName}:`, error.message);
            }
        }

    } catch (error) {
        console.error('💥 Fatal error:', error);
    } finally {
        db.close();
    }

    console.log('\n' + '='.repeat(60));
    console.log('📈 SUMMARY REPORT');
    console.log('='.repeat(60));
    console.log(`✅ Successful groups: ${successCount}/${ALL_GROUPS.length}`);
    console.log(`❌ Failed groups: ${errorCount}/${ALL_GROUPS.length}`);
    console.log(`🛰️  Total satellites: ${totalSatellites} (denormalized)`);
    console.log(`💾 Database: celestrak.db`);
    console.log('='.repeat(60));
    console.log('\n✨ Database generation completed!\n');
}

main().catch(console.error);
