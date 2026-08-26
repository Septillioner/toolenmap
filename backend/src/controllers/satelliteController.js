const { query } = require('../db');
const sharedConstants = require('../../../shared/constants.json');

const DEFAULT_GROUP_NAME = sharedConstants.DEFAULT_GROUP_NAME;
const GROUP_QUERY_ALL = sharedConstants.GROUP_QUERY_ALL;
const MAX_VISIBLE_SATELLITES = sharedConstants.MAX_VISIBLE_SATELLITES;
const MAX_REQUESTED_GROUPS = 32;
const SEARCH_RESULT_LIMIT = sharedConstants.SEARCH_RESULT_LIMIT;
const SEARCH_QUERY_MIN_LENGTH = sharedConstants.SEARCH_QUERY_MIN_LENGTH;
const LIKE_ESCAPE_CHAR = '!';

const SATELLITE_SELECT_COLUMNS = `
    name AS "OBJECT_NAME",
    intl_designator AS "OBJECT_ID",
    epoch_date AS "EPOCH",
    mean_motion AS "MEAN_MOTION",
    eccentricity AS "ECCENTRICITY",
    inclination AS "INCLINATION",
    right_ascension AS "RA_OF_ASC_NODE",
    arg_of_perigee AS "ARG_OF_PERICENTER",
    mean_anomaly AS "MEAN_ANOMALY",
    ephemeris_type AS "EPHEMERIS_TYPE",
    classification AS "CLASSIFICATION_TYPE",
    catalog_number AS "NORAD_CAT_ID",
    element_number AS "ELEMENT_SET_NO",
    rev_number AS "REV_AT_EPOCH",
    bstar AS "BSTAR",
    mean_motion_dot AS "MEAN_MOTION_DOT",
    mean_motion_ddot AS "MEAN_MOTION_DDOT",
    group_name AS "GROUP_NAME",
    line1,
    line2
`;

function sqlPlaceholders(startIndex, count) {
    return Array.from({ length: count }, (_, i) => `$${startIndex + i}`).join(', ');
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
        SELECT DISTINCT ON (catalog_number)
            ${SATELLITE_SELECT_COLUMNS}
        FROM satellites
        ${whereClause}
        ORDER BY catalog_number, id DESC
    `;
}

async function fetchUniqueSatellites(groupNames, limit) {
    if (groupNames === null) {
        const result = await query(`${latestRowPerCatalogSql()} LIMIT $1`, [limit]);
        return result.rows;
    }

    if (groupNames.length === 0) {
        return fetchUniqueSatellites([DEFAULT_GROUP_NAME], limit);
    }

    const placeholders = sqlPlaceholders(1, groupNames.length);
    const limitParam = groupNames.length + 1;
    const result = await query(
        `${latestRowPerCatalogSql(`group_name IN (${placeholders})`)} LIMIT $${limitParam}`,
        [...groupNames, limit]
    );
    return result.rows;
}

async function fetchSearchResults(searchTerm, groupNames, limit) {
    const pattern = `%${escapeLikePattern(searchTerm)}%`;
    const matchClause = `(
        name ILIKE $1 ESCAPE '${LIKE_ESCAPE_CHAR}'
        OR CAST(catalog_number AS TEXT) ILIKE $2 ESCAPE '${LIKE_ESCAPE_CHAR}'
    )`;

    const params = [pattern, pattern];
    let groupClause = '';

    if (groupNames !== null && groupNames.length > 0) {
        const placeholders = sqlPlaceholders(params.length + 1, groupNames.length);
        groupClause = ` AND group_name IN (${placeholders})`;
        params.push(...groupNames);
    }

    const whereSql = `${matchClause}${groupClause}`;
    const limitParamIndex = params.length + 1;

    const countResult = await query(
        `
        SELECT COUNT(*)::INT AS total FROM (
            SELECT catalog_number
            FROM satellites
            WHERE ${whereSql}
            GROUP BY catalog_number
        ) catalog_matches
        `,
        params
    );

    const satellitesResult = await query(
        `${latestRowPerCatalogSql(whereSql)} LIMIT $${limitParamIndex}`,
        [...params, limit]
    );

    return {
        satellites: satellitesResult.rows,
        total: countResult.rows[0] ? countResult.rows[0].total : 0,
    };
}

async function fetchLatestSatellite(whereSql, params) {
    const result = await query(`${latestRowPerCatalogSql(whereSql)} LIMIT 1`, params);
    return result.rows[0] || null;
}

exports.getList = async (req, res) => {
    try {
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
            const { satellites, total } = await fetchSearchResults(
                searchTerm,
                groupFilter,
                SEARCH_RESULT_LIMIT
            );
            return res.json({ satellites, total });
        }

        const satellites = wantsAll
            ? await fetchUniqueSatellites(null, MAX_VISIBLE_SATELLITES)
            : await fetchUniqueSatellites(
                requestedGroups.length > 0 ? requestedGroups : [DEFAULT_GROUP_NAME],
                MAX_VISIBLE_SATELLITES
            );

        res.json({ satellites });
    } catch (error) {
        console.error('Error fetching satellite list:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

exports.getGroups = async (req, res) => {
    try {
        const result = await query(`
            SELECT name, COALESCE(satellite_count, 0) AS satellite_count
            FROM groups
            ORDER BY name
        `);

        res.json({ groups: result.rows });
    } catch (error) {
        console.error('Error fetching satellite groups:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

exports.getSatellite = async (req, res) => {
    try {
        const { sat_id, sat_name } = req.query;
        let satellite = null;

        if (sat_id) {
            satellite = await fetchLatestSatellite(
                'CAST(catalog_number AS TEXT) = $1 OR intl_designator = $1',
                [sat_id]
            );
        } else if (sat_name) {
            satellite = await fetchLatestSatellite('LOWER(name) = LOWER($1)', [sat_name]);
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
