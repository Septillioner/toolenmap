const zlib = require('zlib');
const crypto = require('crypto');

// Pinned release, not a floating "latest": the schema and the row set must be
// reproducible, and a silent upstream revision would change every star id.
const HYG_CATALOG_VERSION = 'HYG v4.4';
const HYG_DATA_LICENSE = 'CC BY-SA 4.0';
const HYG_ATTRIBUTION = 'HYG Database, David Nash / Astronexus';
// Codeberg stores the CSV in git LFS. The /raw/ path returns the 133-byte LFS
// pointer; /media/ is the only path that serves the actual archive.
const HYG_CATALOG_URL = 'https://codeberg.org/astronexus/hyg/media/branch/main/data/hyg/CURRENT/hyg_v44.csv.gz';
const HYG_CATALOG_SHA256 = '00b349893b9a53106dd488d8371e8d2fa586043e500bb3cdb8bff3931682197d';

const DEFAULT_REQUEST_TIMEOUT_MS = 120_000;
const USER_AGENT = 'ToolenMap-Backend-Sync/1.0';
const HTTP_METHOD_GET = 'GET';
const MS_PER_SECOND = 1000;
const GZIP_MAGIC_BYTE_0 = 0x1f;
const GZIP_MAGIC_BYTE_1 = 0x8b;
const MIN_PLAUSIBLE_ARCHIVE_BYTES = 1_000_000;

class HygRequestError extends Error {
    constructor(message, details = {}) {
        super(message);
        this.name = 'HygRequestError';
        this.url = details.url || HYG_CATALOG_URL;
        this.status = details.status || null;
    }
}

function getHygCatalogUrl() {
    return HYG_CATALOG_URL;
}

/**
 * The checksum is a hard gate rather than a warning: a truncated or replaced
 * archive would otherwise be parsed into a partial catalog and then prune every
 * row the partial file happens to omit.
 */
function assertExpectedChecksum(actualChecksum, expectedChecksum) {
    if (expectedChecksum === actualChecksum) {
        return;
    }
    throw new HygRequestError(
        [
            'HYG archive checksum mismatch - refusing to ingest.',
            `Expected: ${expectedChecksum}`,
            `Actual:   ${actualChecksum}`,
            `Request:  ${HTTP_METHOD_GET} ${HYG_CATALOG_URL}`,
        ].join('\n'),
    );
}

function assertGzipArchive(buffer) {
    if (buffer.length < MIN_PLAUSIBLE_ARCHIVE_BYTES) {
        throw new HygRequestError(
            `HYG archive is implausibly small (${buffer.length} bytes) - the LFS pointer was served instead of the data`,
        );
    }
    if (buffer[0] !== GZIP_MAGIC_BYTE_0 || buffer[1] !== GZIP_MAGIC_BYTE_1) {
        throw new HygRequestError('HYG archive is not gzip encoded');
    }
}

async function downloadArchive(timeoutMs) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
        const response = await fetch(HYG_CATALOG_URL, {
            method: HTTP_METHOD_GET,
            signal: controller.signal,
            headers: { 'User-Agent': USER_AGENT },
        });

        if (!response.ok) {
            throw new HygRequestError(
                `HYG HTTP ${response.status} (${response.statusText || 'Fetch failed'})`,
                { status: response.status },
            );
        }

        return Buffer.from(await response.arrayBuffer());
    } catch (error) {
        if (error instanceof HygRequestError) {
            throw error;
        }
        if (error.name === 'AbortError' || error.name === 'TimeoutError') {
            throw new HygRequestError(
                `HYG request timed out after ${timeoutMs / MS_PER_SECOND}s`,
            );
        }
        throw new HygRequestError(`HYG network error: ${error.message}`);
    } finally {
        clearTimeout(timer);
    }
}

/**
 * Downloads the pinned archive, verifies its digest and returns the decompressed
 * CSV text plus the provenance the ingest records alongside the rows.
 */
async function fetchHygCatalogCsv(options = {}) {
    const timeoutMs = typeof options.timeoutMs === 'number'
        ? options.timeoutMs
        : DEFAULT_REQUEST_TIMEOUT_MS;
    const expectedChecksum = typeof options.expectedChecksum === 'string'
        ? options.expectedChecksum
        : HYG_CATALOG_SHA256;

    const archive = await downloadArchive(timeoutMs);
    assertGzipArchive(archive);

    const checksum = crypto.createHash('sha256').update(archive).digest('hex');
    assertExpectedChecksum(checksum, expectedChecksum);

    return {
        csv: zlib.gunzipSync(archive).toString('utf8'),
        checksum,
        archiveBytes: archive.length,
        url: HYG_CATALOG_URL,
        catalogVersion: HYG_CATALOG_VERSION,
        dataLicense: HYG_DATA_LICENSE,
        attribution: HYG_ATTRIBUTION,
    };
}

module.exports = {
    HYG_CATALOG_URL,
    HYG_CATALOG_SHA256,
    HYG_CATALOG_VERSION,
    HYG_DATA_LICENSE,
    HYG_ATTRIBUTION,
    DEFAULT_REQUEST_TIMEOUT_MS,
    HygRequestError,
    getHygCatalogUrl,
    fetchHygCatalogCsv,
};
