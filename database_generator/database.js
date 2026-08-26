import { readFile } from 'fs/promises';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import dotenv from 'dotenv';
import pg from 'pg';

const { Pool } = pg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: join(__dirname, '.env') });
dotenv.config({ path: join(__dirname, '../.env') });

const SCHEMA_PATH = join(__dirname, '../database/schema.sql');
const DEFAULT_POSTGRES_HOST = '127.0.0.1';
const DEFAULT_POSTGRES_PORT = 5432;
const DEFAULT_POSTGRES_USER = 'toolenmap';
const DEFAULT_POSTGRES_PASSWORD = 'toolenmap';
const DEFAULT_POSTGRES_DB = 'toolenmap';

function resolveDatabaseUrl() {
    if (process.env.DATABASE_URL) {
        return process.env.DATABASE_URL;
    }

    const user = process.env.POSTGRES_USER || DEFAULT_POSTGRES_USER;
    const password = process.env.POSTGRES_PASSWORD || DEFAULT_POSTGRES_PASSWORD;
    const host = process.env.POSTGRES_HOST || DEFAULT_POSTGRES_HOST;
    const port = process.env.POSTGRES_PORT || String(DEFAULT_POSTGRES_PORT);
    const database = process.env.POSTGRES_DB || DEFAULT_POSTGRES_DB;

    return `postgresql://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:${port}/${database}`;
}

export async function createDatabase() {
    const pool = new Pool({
        connectionString: resolveDatabaseUrl(),
    });

    const schemaSql = await readFile(SCHEMA_PATH, 'utf8');
    await pool.query(schemaSql);
    console.log('Database schema created successfully (Flattened)');
    return pool;
}

export async function insertCategory(client, categoryName) {
    const result = await client.query(
        `
        INSERT INTO categories (name) VALUES ($1)
        ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
        RETURNING id
        `,
        [categoryName]
    );
    return result.rows[0].id;
}

export async function insertOrUpdateGroup(client, groupName, categoryId) {
    const result = await client.query(
        `
        INSERT INTO groups (name, category_id, last_updated)
        VALUES ($1, $2, NOW())
        ON CONFLICT (name) DO UPDATE SET
          last_updated = NOW(),
          category_id = EXCLUDED.category_id
        RETURNING id
        `,
        [groupName, categoryId]
    );
    return result.rows[0].id;
}

export async function insertSatellite(client, satelliteData, groupId, groupName) {
    const line1 = satelliteData.line1;
    const line2 = satelliteData.line2;

    await client.query(
        `
        INSERT INTO satellites (
          group_id, group_name, catalog_number, name, classification, intl_designator,
          epoch_year, epoch_day, epoch_date, mean_motion_dot, mean_motion_ddot,
          bstar, ephemeris_type, element_number, inclination, right_ascension,
          eccentricity, arg_of_perigee, mean_anomaly, mean_motion, rev_number,
          line1, line2, updated_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16,
          $17, $18, $19, $20, $21, $22, $23, NOW()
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
          updated_at = NOW()
        `,
        [
            groupId,
            groupName,
            satelliteData.catalogNumber,
            satelliteData.name,
            satelliteData.classification,
            satelliteData.intlDesignator,
            satelliteData.epochYear,
            satelliteData.epochDay,
            satelliteData.epochDate,
            satelliteData.meanMotionDot,
            satelliteData.meanMotionDdot,
            satelliteData.bstar,
            satelliteData.ephemerisType,
            satelliteData.elementNumber,
            satelliteData.inclination,
            satelliteData.rightAscension,
            satelliteData.eccentricity,
            satelliteData.argOfPerigee,
            satelliteData.meanAnomaly,
            satelliteData.meanMotion,
            satelliteData.revNumber,
            line1,
            line2,
        ]
    );
}

export async function insertSyncHistory(client, groupName, count, status, errorMessage = null) {
    await client.query(
        `
        INSERT INTO sync_history (group_name, satellites_count, status, error_message)
        VALUES ($1, $2, $3, $4)
        `,
        [groupName, count, status, errorMessage]
    );
}

export async function updateGroupSatelliteCount(client, groupId, groupName) {
    await client.query(
        `
        UPDATE groups
        SET satellite_count = (
          SELECT COUNT(*)::INT FROM satellites WHERE group_name = $1
        )
        WHERE id = $2
        `,
        [groupName, groupId]
    );
}
