const CATALOG_CACHE_MAX_AGE_SECONDS = 60;
const CATALOG_STALE_WHILE_REVALIDATE_SECONDS = 300;
const CACHE_CONTROL_CATALOG = `public, max-age=${CATALOG_CACHE_MAX_AGE_SECONDS}, stale-while-revalidate=${CATALOG_STALE_WHILE_REVALIDATE_SECONDS}`;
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

function sendNotModified(res, quotedEtag) {
    applyCatalogCacheHeaders(res, quotedEtag);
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
    quoteEtag,
    clientHasMatchingEtag,
    sendNotModified,
    toEtagPart,
};
