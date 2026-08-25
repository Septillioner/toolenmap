const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const sharedConstants = require('../../../shared/constants.json');

const SAT_DB_ENV_PATH = process.env.SAT_DB_PATH;
const BACKEND_SAT_DB_PATH = path.join(__dirname, '../../data/sat.db');
const GENERATOR_CELESTRAK_DB_PATH = path.join(__dirname, '../../../database_generator/celestrak.db');

const DEFAULT_GROUP_NAME = sharedConstants.DEFAULT_GROUP_NAME;
const GROUP_QUERY_ALL = sharedConstants.GROUP_QUERY_ALL;
const MAX_VISIBLE_SATELLITES = sharedConstants.MAX_VISIBLE_SATELLITES;
const MAX_REQUESTED_GROUPS = 32;
const GROUPS_TABLE_NAME = 'groups';
const SEARCH_RESULT_LIMIT = sharedConstants.SEARCH_RESULT_LIMIT;
const SEARCH_QUERY_MIN_LENGTH = sharedConstants.SEARCH_QUERY_MIN_LENGTH;
const LIKE_ESCAPE_CHAR = '!';

const SATELLITE_SELECT_COLUMNS = `
    name as OBJECT_NAME,
    intl_designator as OBJECT_ID,
    epoch_date as EPOCH,
    mean_motion as MEAN_MOTION,
    eccentricity as ECCENTRICITY,
    inclination as INCLINATION,
    right_ascension as RA_OF_ASC_NODE,
    arg_of_perigee as ARG_OF_PERICENTER,
    mean_anomaly as MEAN_ANOMALY,
    ephemeris_type as EPHEMERIS_TYPE,
    classification as CLASSIFICATION_TYPE,
    catalog_number as NORAD_CAT_ID,
    element_number as ELEMENT_SET_NO,
    rev_number as REV_AT_EPOCH,
    bstar as BSTAR,
    mean_motion_dot as MEAN_MOTION_DOT,
    mean_motion_ddot as MEAN_MOTION_DDOT,
    group_name as GROUP_NAME,
    line1,
    line2
`;

function resolveSatelliteDbPath() {
    if (SAT_DB_ENV_PATH) {
        return SAT_DB_ENV_PATH;
    }
    if (fs.existsSync(BACKEND_SAT_DB_PATH)) {
        return BACKEND_SAT_DB_PATH;
    }
    if (fs.existsSync(GENERATOR_CELESTRAK_DB_PATH)) {
        return GENERATOR_CELESTRAK_DB_PATH;
    }
    return null;
}

const dbPath = resolveSatelliteDbPath();

let db = null;
if (dbPath) {
    try {
        db = new Database(dbPath, { readonly: true });
        console.log('Connected to satellite database at', dbPath);
    } catch (error) {
        console.error('Failed to connect to satellite database:', error);
    }
} else {
    console.error('Satellite database not found. Set SAT_DB_PATH or generate celestrak.db.');
}

function tableExists(tableName) {
    if (!db) {
        return false;
    }
    const row = db.prepare(
        `SELECT 1 AS present FROM sqlite_master WHERE type = 'table' AND name = ?`
    ).get(tableName);
    return Boolean(row);
}

const GROUPS_TABLE_EXISTS = tableExists(GROUPS_TABLE_NAME);

function sqlPlaceholders(count) {
    return Array.from({ length: count }, () => '?').join(', ');
}

function parseSearchQuery(rawQuery) {
    if (rawQuery == null) {
        return '';
    }

    const value = Array.isArray(rawQuery) ? rawQuery[0] : rawQuery;
    if (typeof value !== 'string') {
        return '';
    }

    return value.trim();
}

function escapeLikePattern(value) {
    return value.replace(/[!%_]/g, (char) => LIKE_ESCAPE_CHAR + char);
}

function parseRequestedGroups(groupQuery) {
    if (groupQuery == null || groupQuery === '') {
        return [];
    }

    const rawParts = Array.isArray(groupQuery) ? groupQuery : [groupQuery];
    const names = [];
    const seen = new Set();

    for (const part of rawParts) {
        if (typeof part !== 'string') {
            continue;
        }
        for (const token of part.split(',')) {
            const name = token.trim();
            if (!name || seen.has(name)) {
                continue;
            }
            seen.add(name);
            names.push(name);
            if (names.length >= MAX_REQUESTED_GROUPS) {
                return names;
            }
        }
    }

    return names;
}

function latestRowPerCatalogSql(whereSql = '') {
    const whereClause = whereSql ? ` WHERE ${whereSql}` : '';
    return `
        SELECT ${SATELLITE_SELECT_COLUMNS}
        FROM satellites
        WHERE id IN (
            SELECT MAX(id) FROM satellites${whereClause}
            GROUP BY catalog_number
        )
    `;
}

function fetchUniqueSatellites(groupNames, limit) {
    if (groupNames === null) {
        return db.prepare(`${latestRowPerCatalogSql()} LIMIT ?`).all(limit);
    }

    if (groupNames.length === 0) {
        return fetchUniqueSatellites([DEFAULT_GROUP_NAME], limit);
    }

    const placeholders = sqlPlaceholders(groupNames.length);
    const stmt = db.prepare(
        `${latestRowPerCatalogSql(`group_name IN (${placeholders})`)} LIMIT ?`
    );
    return stmt.all(...groupNames, limit);
}

function fetchSearchResults(searchTerm, groupNames, limit) {
    const pattern = `%${escapeLikePattern(searchTerm)}%`;
    const matchClause = `(
        name LIKE ? ESCAPE '${LIKE_ESCAPE_CHAR}' COLLATE NOCASE
        OR CAST(catalog_number AS TEXT) LIKE ? ESCAPE '${LIKE_ESCAPE_CHAR}' COLLATE NOCASE
    )`;

    const params = [pattern, pattern];
    let groupClause = '';

    if (groupNames !== null && groupNames.length > 0) {
        const placeholders = sqlPlaceholders(groupNames.length);
        groupClause = ` AND group_name IN (${placeholders})`;
        params.push(...groupNames);
    }

    const whereSql = `${matchClause}${groupClause}`;

    const countRow = db.prepare(`
        SELECT COUNT(*) AS total FROM (
            SELECT catalog_number
            FROM satellites
            WHERE ${whereSql}
            GROUP BY catalog_number
        )
    `).get(...params);

    const satellites = db.prepare(
        `${latestRowPerCatalogSql(whereSql)} LIMIT ?`
    ).all(...params, limit);

    return {
        satellites,
        total: countRow ? countRow.total : 0,
    };
}

function fetchLatestSatellite(whereSql, ...params) {
    return db.prepare(`${latestRowPerCatalogSql(whereSql)} LIMIT 1`).get(...params);
}

exports.getList = (req, res) => {
    try {
        if (!db) {
            return res.status(500).json({ error: 'Database not available' });
        }

        const searchTerm = parseSearchQuery(req.query.q);
        const requestedGroups = parseRequestedGroups(req.query.group);
        const wantsAll = requestedGroups.some(
            (name) => name.toLowerCase() === GROUP_QUERY_ALL
        );

        if (searchTerm.length > 0) {
            if (searchTerm.length < SEARCH_QUERY_MIN_LENGTH) {
                return res.json({ satellites: [], total: 0 });
            }

            const groupFilter = (wantsAll || requestedGroups.length === 0)
                ? null
                : requestedGroups;
            const { satellites, total } = fetchSearchResults(
                searchTerm,
                groupFilter,
                SEARCH_RESULT_LIMIT
            );
            return res.json({ satellites, total });
        }

        const satellites = wantsAll
            ? fetchUniqueSatellites(null, MAX_VISIBLE_SATELLITES)
            : fetchUniqueSatellites(
                requestedGroups.length > 0 ? requestedGroups : [DEFAULT_GROUP_NAME],
                MAX_VISIBLE_SATELLITES
            );

        res.json({ satellites });
    } catch (error) {
        console.error('Error fetching satellite list:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

exports.getGroups = (req, res) => {
    try {
        if (!db) {
            return res.status(500).json({ error: 'Database not available' });
        }

        let groups;
        if (GROUPS_TABLE_EXISTS) {
            groups = db.prepare(`
                SELECT name, COALESCE(satellite_count, 0) AS satellite_count
                FROM groups
                ORDER BY name
            `).all();
        } else {
            groups = db.prepare(`
                SELECT group_name AS name, COUNT(*) AS satellite_count
                FROM satellites
                GROUP BY group_name
                ORDER BY name
            `).all();
        }

        res.json({ groups });
    } catch (error) {
        console.error('Error fetching satellite groups:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

exports.getSatellite = (req, res) => {
    try {
        if (!db) {
            return res.status(500).json({ error: 'Database not available' });
        }

        const { sat_id, sat_name } = req.query;
        let satellite = null;

        if (sat_id) {
            satellite = fetchLatestSatellite(
                'catalog_number = ? OR intl_designator = ?',
                sat_id,
                sat_id
            );
        } else if (sat_name) {
            satellite = fetchLatestSatellite('lower(name) = lower(?)', sat_name);
        }

        if (!satellite) {
            return res.status(404).json({ error: 'Satellite not found' });
        }

        res.json({ satellite });
    } catch (error) {
        console.error('Error fetching satellite:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};
