const { knex } = require('../db');
const sharedConstants = require('../../../shared/constants.json');

const DEFAULT_GROUP_NAME = sharedConstants.DEFAULT_GROUP_NAME;
const GROUP_QUERY_ALL = sharedConstants.GROUP_QUERY_ALL;
const MAX_VISIBLE_SATELLITES = sharedConstants.MAX_VISIBLE_SATELLITES;
const MAX_REQUESTED_GROUPS = 32;
const SEARCH_RESULT_LIMIT = sharedConstants.SEARCH_RESULT_LIMIT;
const SEARCH_QUERY_MIN_LENGTH = sharedConstants.SEARCH_QUERY_MIN_LENGTH;
const LIKE_ESCAPE_CHAR = '!';

const SATELLITE_SELECT = {
    OBJECT_NAME: 'name',
    OBJECT_ID: 'intl_designator',
    EPOCH: 'epoch_date',
    MEAN_MOTION: 'mean_motion',
    ECCENTRICITY: 'eccentricity',
    INCLINATION: 'inclination',
    RA_OF_ASC_NODE: 'right_ascension',
    ARG_OF_PERICENTER: 'arg_of_perigee',
    MEAN_ANOMALY: 'mean_anomaly',
    EPHEMERIS_TYPE: 'ephemeris_type',
    CLASSIFICATION_TYPE: 'classification',
    NORAD_CAT_ID: 'catalog_number',
    ELEMENT_SET_NO: 'element_number',
    REV_AT_EPOCH: 'rev_number',
    BSTAR: 'bstar',
    MEAN_MOTION_DOT: 'mean_motion_dot',
    MEAN_MOTION_DDOT: 'mean_motion_ddot',
    GROUP_NAME: 'group_name',
    line1: 'line1',
    line2: 'line2',
};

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

function latestRowPerCatalogQuery() {
    return knex('satellites')
        .distinctOn('catalog_number')
        .select(SATELLITE_SELECT)
        .orderBy([
            { column: 'catalog_number', order: 'asc' },
            { column: 'id', order: 'desc' },
        ]);
}

function applySearchMatch(builder, pattern) {
    builder.where(function matchNameOrCatalog() {
        this.whereRaw(`name ILIKE ? ESCAPE '${LIKE_ESCAPE_CHAR}'`, [pattern])
            .orWhereRaw(
                `CAST(catalog_number AS TEXT) ILIKE ? ESCAPE '${LIKE_ESCAPE_CHAR}'`,
                [pattern],
            );
    });
}

async function fetchUniqueSatellites(groupNames, limit) {
    if (groupNames === null) {
        return latestRowPerCatalogQuery().limit(limit);
    }

    if (groupNames.length === 0) {
        return fetchUniqueSatellites([DEFAULT_GROUP_NAME], limit);
    }

    return latestRowPerCatalogQuery()
        .whereIn('group_name', groupNames)
        .limit(limit);
}

async function fetchSearchResults(searchTerm, groupNames, limit) {
    const pattern = `%${escapeLikePattern(searchTerm)}%`;

    const countQuery = knex('satellites');
    applySearchMatch(countQuery, pattern);
    if (groupNames !== null && groupNames.length > 0) {
        countQuery.whereIn('group_name', groupNames);
    }
    const countRow = await countQuery.countDistinct('catalog_number as total').first();

    const listQuery = latestRowPerCatalogQuery();
    applySearchMatch(listQuery, pattern);
    if (groupNames !== null && groupNames.length > 0) {
        listQuery.whereIn('group_name', groupNames);
    }

    const satellites = await listQuery.limit(limit);

    return {
        satellites,
        total: countRow ? Number(countRow.total) : 0,
    };
}

async function fetchLatestSatelliteById(satId) {
    return latestRowPerCatalogQuery()
        .where(function matchId() {
            this.whereRaw('CAST(catalog_number AS TEXT) = ?', [satId])
                .orWhere('intl_designator', satId);
        })
        .first();
}

async function fetchLatestSatelliteByName(satName) {
    return latestRowPerCatalogQuery()
        .whereRaw('LOWER(name) = LOWER(?)', [satName])
        .first();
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
        const groups = await knex('groups')
            .select('name')
            .select(knex.raw('COALESCE(satellite_count, 0) AS satellite_count'))
            .orderBy('name');

        res.json({ groups });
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
            satellite = await fetchLatestSatelliteById(sat_id);
        } else if (sat_name) {
            satellite = await fetchLatestSatelliteByName(sat_name);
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
