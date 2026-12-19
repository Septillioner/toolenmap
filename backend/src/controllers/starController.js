const { knex } = require('../db');
const sharedConstants = require('../../../shared/constants.json');
const {
    applyCatalogCacheHeaders,
    applySatelliteListCacheHeaders,
    quoteEtag,
    clientHasMatchingEtag,
    sendNotModified,
    toEtagPart,
} = require('../httpCache');
const {
    SNAPSHOT_CONTENT_TYPE,
    readOrBuildSnapshot,
} = require('../starCatalogSnapshot');
const { CATALOG_META_ROW_ID } = require('../ingestion/starSyncService');

const STAR_CATALOG = sharedConstants.STAR_CATALOG;
const SEARCH_RESULT_LIMIT = STAR_CATALOG.SEARCH_RESULT_LIMIT;
const SEARCH_QUERY_MIN_LENGTH = STAR_CATALOG.SEARCH_QUERY_MIN_LENGTH;
const LIKE_ESCAPE_CHAR = '!';
const CATALOG_ETAG_PREFIX = 'star';
const HTTP_SERVICE_UNAVAILABLE = 503;
const HTTP_INTERNAL_SERVER_ERROR = 500;
const ERROR_CATALOG_EMPTY = 'Star catalog has not been ingested yet';
const ERROR_INTERNAL = 'Internal server error';
const DATA_LICENSE_HEADER = 'X-Data-License';
const DATA_SOURCE_HEADER = 'X-Data-Source';

const SEARCH_SELECT = [
    'star_id',
    'hip',
    'hd',
    'proper_name',
    'bayer_flamsteed',
    'constellation',
    'magnitude',
    'spectral_type',
    'distance_parsec',
];

function parseSearchQuery(rawQuery) {
    if (rawQuery == null) {
        return '';
    }
    const value = Array.isArray(rawQuery) ? rawQuery[0] : rawQuery;
    return typeof value === 'string' ? value.trim() : '';
}

function escapeLikePattern(value) {
    return value.replace(/[!%_]/g, (character) => LIKE_ESCAPE_CHAR + character);
}

async function fetchCatalogEtag() {
    const [countRow, metaRow] = await Promise.all([
        knex('stars').count({ count: '*' }).first(),
        knex('star_catalog_meta').where({ id: CATALOG_META_ROW_ID }).first(),
    ]);

    const token = [
        CATALOG_ETAG_PREFIX,
        STAR_CATALOG.SCHEMA_VERSION,
        toEtagPart(countRow?.count),
        toEtagPart(metaRow?.catalog_version),
        toEtagPart(metaRow?.source_checksum),
    ].join('-');

    return {
        etag: quoteEtag(token),
        starCount: Number(countRow?.count ?? 0),
        meta: metaRow ?? null,
    };
}

function applyProvenanceHeaders(res, meta) {
    if (meta?.data_license) {
        res.set(DATA_LICENSE_HEADER, meta.data_license);
    }
    if (meta?.catalog_version) {
        res.set(DATA_SOURCE_HEADER, meta.catalog_version);
    }
}

/**
 * Binary render snapshot. It is immutable for a given catalog generation, so it
 * reuses the long satellite-list freshness window rather than the 60 s default.
 */
exports.getCatalog = async (req, res) => {
    try {
        const { etag, starCount, meta } = await fetchCatalogEtag();

        if (starCount === 0) {
            res.status(HTTP_SERVICE_UNAVAILABLE).json({ error: ERROR_CATALOG_EMPTY });
            return;
        }

        applyProvenanceHeaders(res, meta);

        if (clientHasMatchingEtag(req, etag)) {
            sendNotModified(res, etag, applySatelliteListCacheHeaders);
            return;
        }

        const snapshot = await readOrBuildSnapshot(etag);
        applySatelliteListCacheHeaders(res, etag);
        res.type(SNAPSHOT_CONTENT_TYPE).send(snapshot);
    } catch (error) {
        console.error('Error building star catalog snapshot:', error);
        res.status(HTTP_INTERNAL_SERVER_ERROR).json({ error: ERROR_INTERNAL });
    }
};

/**
 * Designation search over the precomputed search_text blob. Prefix matches rank
 * ahead of substring matches so typing "sir" surfaces Sirius before every star
 * whose HD number happens to contain those digits, then brightness decides.
 */
async function fetchStarSearchResults(searchTerm, limit) {
    const escaped = escapeLikePattern(searchTerm.toLowerCase());
    const prefixPattern = `${escaped}%`;
    const containsPattern = `%${escaped}%`;

    return knex('stars')
        .select(SEARCH_SELECT)
        .whereRaw(`search_text LIKE ? ESCAPE '${LIKE_ESCAPE_CHAR}'`, [containsPattern])
        .orderByRaw(
            `CASE WHEN search_text LIKE ? ESCAPE '${LIKE_ESCAPE_CHAR}' THEN 0 ELSE 1 END, magnitude ASC`,
            [prefixPattern],
        )
        .limit(limit);
}

exports.search = async (req, res) => {
    try {
        const { etag, meta } = await fetchCatalogEtag();
        applyProvenanceHeaders(res, meta);

        if (clientHasMatchingEtag(req, etag)) {
            sendNotModified(res, etag);
            return;
        }

        const searchTerm = parseSearchQuery(req.query.q);
        if (searchTerm.length < SEARCH_QUERY_MIN_LENGTH) {
            applyCatalogCacheHeaders(res, etag);
            res.json({ stars: [] });
            return;
        }

        const stars = await fetchStarSearchResults(searchTerm, SEARCH_RESULT_LIMIT);
        applyCatalogCacheHeaders(res, etag);
        res.json({ stars });
    } catch (error) {
        console.error('Error searching stars:', error);
        res.status(HTTP_INTERNAL_SERVER_ERROR).json({ error: ERROR_INTERNAL });
    }
};
