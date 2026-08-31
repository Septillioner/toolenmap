// Serialized response cache for the expensive catalog reads (full group listings
// and the group index). Bodies are stored as JSON strings so a hit skips both the
// distinctOn query and re-serializing ~20k rows.

const CACHE_TTL_MS = 2 * 60 * 60 * 1000;
const MAX_ENTRIES = 16;
const LIST_KEY_PREFIX = 'list:';
const LIST_KEY_ALL = 'list:all';
const GROUPS_KEY = 'groups';

const entries = new Map();
const inflight = new Map();
let currentEtag = null;

function satelliteListCacheKey(groupNames) {
    if (groupNames === null) {
        return LIST_KEY_ALL;
    }
    return LIST_KEY_PREFIX + [...groupNames].sort().join(',');
}

function groupIndexCacheKey() {
    return GROUPS_KEY;
}

// The CLI sync runs in its own process, so there is no in-process invalidation
// hook to rely on: the catalog ETag is the only signal both paths share.
function dropStaleGeneration(etag) {
    if (currentEtag === etag) {
        return;
    }
    currentEtag = etag;
    entries.clear();
    inflight.clear();
}

function readFresh(key) {
    const entry = entries.get(key);
    if (entry === undefined) {
        return null;
    }
    if (Date.now() >= entry.expiresAt) {
        entries.delete(key);
        return null;
    }
    // Map preserves insertion order, so re-inserting marks this as most recent.
    entries.delete(key);
    entries.set(key, entry);
    return entry.body;
}

function evictOldest() {
    while (entries.size > MAX_ENTRIES) {
        const oldestKey = entries.keys().next().value;
        entries.delete(oldestKey);
    }
}

function write(key, body) {
    entries.set(key, { body, expiresAt: Date.now() + CACHE_TTL_MS });
    evictOldest();
}

/**
 * Returns the cached JSON body for `key` within the generation identified by
 * `etag`, building it with `buildPayload` on a miss. Concurrent misses for the
 * same key share a single build.
 */
async function readOrBuildJsonBody(key, etag, buildPayload) {
    dropStaleGeneration(etag);

    const cached = readFresh(key);
    if (cached !== null) {
        return cached;
    }

    const pending = inflight.get(key);
    if (pending !== undefined) {
        return pending;
    }

    const build = (async () => {
        const payload = await buildPayload();
        const body = JSON.stringify(payload);
        write(key, body);
        return body;
    })();

    inflight.set(key, build);
    try {
        return await build;
    } finally {
        inflight.delete(key);
    }
}

module.exports = {
    satelliteListCacheKey,
    groupIndexCacheKey,
    readOrBuildJsonBody,
};
