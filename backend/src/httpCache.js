const CATALOG_CACHE_MAX_AGE_SECONDS = 60;
const CATALOG_STALE_WHILE_REVALIDATE_SECONDS = 300;
const CACHE_CONTROL_CATALOG = `public, max-age=${CATALOG_CACHE_MAX_AGE_SECONDS}, stale-while-revalidate=${CATALOG_STALE_WHILE_REVALIDATE_SECONDS}`;
// Full group listings are the expensive payload (~20k TLE rows) and only change
// on ingestion, so they revalidate far less often than search or transmitters.
const SATELLITE_LIST_CACHE_MAX_AGE_SECONDS = 7200;
const SATELLITE_LIST_STALE_WHILE_REVALIDATE_SECONDS = 300;
const CACHE_CONTROL_SATELLITE_LIST = `public, max-age=${SATELLITE_LIST_CACHE_MAX_AGE_SECONDS}, stale-while-revalidate=${SATELLITE_LIST_STALE_WHILE_REVALIDATE_SECONDS}`;
const CACHE_CONTROL_PRIVATE_NO_STORE = 'private, no-store';
const HTTP_NOT_MODIFIED = 304;
const IF_NONE_MATCH_ANY = '*';
const ETAG_WEAK_PREFIX = 'W/';
const ETAG_PART_EMPTY = 'empty';

function applyPrivateNoStore(_req, res, next) {
    res.set('Cache-Control', CACHE_CONTROL_PRIVATE_NO_STORE);
    next();
}

function applyCatalogCacheHeaders(res, quotedEtag) {
    res.set('Cache-Control', CACHE_CONTROL_CATALOG);
    res.set('ETag', quotedEtag);
}

function applySatelliteListCacheHeaders(res, quotedEtag) {
    res.set('Cache-Control', CACHE_CONTROL_SATELLITE_LIST);
    res.set('ETag', quotedEtag);
}

function quoteEtag(token) {
    return `"${token}"`;
}

function clientHasMatchingEtag(req, quotedEtag) {
    const header = req.get('If-None-Match');
    if (typeof header !== 'string' || header.trim() === '') {
        return false;
    }
    const trimmed = header.trim();
    if (trimmed === IF_NONE_MATCH_ANY) {
        return true;
    }
    return trimmed.split(',').some((part) => {
        const candidate = part.trim();
        return candidate === quotedEtag || candidate === `${ETAG_WEAK_PREFIX}${quotedEtag}`;
    });
}

// A 304 must repeat the same freshness policy as the 200 it replaces, otherwise
// the client keeps revalidating on the shorter default window.
function sendNotModified(res, quotedEtag, applyHeaders = applyCatalogCacheHeaders) {
    applyHeaders(res, quotedEtag);
    res.status(HTTP_NOT_MODIFIED).end();
}

function toEtagPart(value) {
    if (value == null || value === '') {
        return ETAG_PART_EMPTY;
    }
    if (value instanceof Date) {
        return String(value.getTime());
    }
    return String(value).replaceAll('"', '');
}

module.exports = {
    applyPrivateNoStore,
    applyCatalogCacheHeaders,
    applySatelliteListCacheHeaders,
    quoteEtag,
    clientHasMatchingEtag,
    sendNotModified,
    toEtagPart,
};
