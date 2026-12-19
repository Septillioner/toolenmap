const { knex } = require('./db');
const sharedConstants = require('../../shared/constants.json');
const { CATALOG_META_ROW_ID } = require('./ingestion/starSyncService');

/**
 * Serialized render snapshot of the star catalog.
 *
 * The wire format is a single little-endian binary blob instead of JSON: 119k
 * stars are ~3 MB packed versus ~20 MB of JSON text, and the client can upload
 * the numeric columns to the GPU without walking an object graph.
 *
 * LAYOUT (must stay in sync with frontend/src/utils/starCatalogSnapshot.ts,
 * which reads it; shared/constants.json STAR_CATALOG owns the shared numbers):
 *
 *   header, HEADER_BYTES:
 *     0  ascii[4]  MAGIC_ASCII
 *     4  uint16    schema version
 *     6  uint16    record bytes
 *     8  uint32    star count
 *    12  uint32    metadata json byte length
 *    16  float64   position epoch, Julian year
 *    24  bytes[8]  reserved, zero
 *   metadata: UTF-8 JSON, padded with zeros to a 4-byte boundary. Carries
 *     provenance plus a starId -> designation map for the naked-eye stars.
 *   records: starCount * RECORD_BYTES, ASCENDING MAGNITUDE
 *     0  uint32    star id
 *     4  float32   J2000 right ascension, radians
 *     8  float32   J2000 declination, radians
 *    12  float32   proper motion in RA, rad/year (great-circle, cos(dec) folded in)
 *    16  float32   proper motion in declination, rad/year
 *    20  int16     magnitude * MAGNITUDE_SCALE
 *    22  int16     B-V * COLOR_INDEX_SCALE, or COLOR_INDEX_MISSING
 *
 * float32 resolves ~0.1 arcsec at these magnitudes, well inside the arcminute
 * accuracy target, and halves the payload against float64.
 *
 * Magnitude order is the contract that makes the client LOD trivial: rendering
 * the first N records is exactly "the N brightest stars", so a limiting
 * magnitude is one binary search and a draw count.
 */
const STAR_CATALOG = sharedConstants.STAR_CATALOG;

const MAGIC_BYTES = 4;
const OFFSET_SCHEMA_VERSION = 4;
const OFFSET_RECORD_BYTES = 6;
const OFFSET_STAR_COUNT = 8;
const OFFSET_META_LENGTH = 12;
const OFFSET_EPOCH_JULIAN_YEAR = 16;

const RECORD_OFFSET_STAR_ID = 0;
const RECORD_OFFSET_RA = 4;
const RECORD_OFFSET_DEC = 8;
const RECORD_OFFSET_PM_RA = 12;
const RECORD_OFFSET_PM_DEC = 16;
const RECORD_OFFSET_MAGNITUDE = 20;
const RECORD_OFFSET_COLOR_INDEX = 22;

const ALIGNMENT_BYTES = 4;
const LITTLE_ENDIAN = true;
const INT16_MIN = -32768;
const INT16_MAX = 32767;

const SNAPSHOT_CONTENT_TYPE = 'application/octet-stream';

let cachedSnapshot = null;
let cachedEtag = null;
let inflightBuild = null;

function alignUp(value) {
    return Math.ceil(value / ALIGNMENT_BYTES) * ALIGNMENT_BYTES;
}

function clampToInt16(value) {
    return Math.max(INT16_MIN, Math.min(INT16_MAX, Math.round(value)));
}

function encodeColorIndex(colorIndex) {
    if (colorIndex === null || colorIndex === undefined || !Number.isFinite(colorIndex)) {
        return STAR_CATALOG.COLOR_INDEX_MISSING;
    }
    return clampToInt16(colorIndex * STAR_CATALOG.COLOR_INDEX_SCALE);
}

function writeHeader(view, buffer, starCount, metaByteLength) {
    buffer.write(STAR_CATALOG.MAGIC_ASCII, 0, MAGIC_BYTES, 'ascii');
    view.setUint16(OFFSET_SCHEMA_VERSION, STAR_CATALOG.SCHEMA_VERSION, LITTLE_ENDIAN);
    view.setUint16(OFFSET_RECORD_BYTES, STAR_CATALOG.RECORD_BYTES, LITTLE_ENDIAN);
    view.setUint32(OFFSET_STAR_COUNT, starCount, LITTLE_ENDIAN);
    view.setUint32(OFFSET_META_LENGTH, metaByteLength, LITTLE_ENDIAN);
    view.setFloat64(OFFSET_EPOCH_JULIAN_YEAR, STAR_CATALOG.EPOCH_JULIAN_YEAR, LITTLE_ENDIAN);
}

function writeRecord(view, offset, star) {
    view.setUint32(offset + RECORD_OFFSET_STAR_ID, star.star_id, LITTLE_ENDIAN);
    view.setFloat32(offset + RECORD_OFFSET_RA, star.ra_j2000_rad, LITTLE_ENDIAN);
    view.setFloat32(offset + RECORD_OFFSET_DEC, star.dec_j2000_rad, LITTLE_ENDIAN);
    view.setFloat32(offset + RECORD_OFFSET_PM_RA, star.pm_ra_rad_per_year, LITTLE_ENDIAN);
    view.setFloat32(offset + RECORD_OFFSET_PM_DEC, star.pm_dec_rad_per_year, LITTLE_ENDIAN);
    view.setInt16(
        offset + RECORD_OFFSET_MAGNITUDE,
        clampToInt16(star.magnitude * STAR_CATALOG.MAGNITUDE_SCALE),
        LITTLE_ENDIAN,
    );
    view.setInt16(
        offset + RECORD_OFFSET_COLOR_INDEX,
        encodeColorIndex(star.color_index),
        LITTLE_ENDIAN,
    );
}

function encodeSnapshot(stars, meta) {
    const metaJson = Buffer.from(JSON.stringify(meta), 'utf8');
    const metaByteLength = metaJson.length;
    const recordsOffset = STAR_CATALOG.HEADER_BYTES + alignUp(metaByteLength);
    const totalBytes = recordsOffset + stars.length * STAR_CATALOG.RECORD_BYTES;

    const buffer = Buffer.alloc(totalBytes);
    const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);

    writeHeader(view, buffer, stars.length, metaByteLength);
    metaJson.copy(buffer, STAR_CATALOG.HEADER_BYTES);

    for (let i = 0; i < stars.length; i++) {
        writeRecord(view, recordsOffset + i * STAR_CATALOG.RECORD_BYTES, stars[i]);
    }

    return buffer;
}

async function readCatalogMeta() {
    return knex('star_catalog_meta').where({ id: CATALOG_META_ROW_ID }).first();
}

/**
 * Designations for the stars a user can actually see and click, keyed by star
 * id. Only naked-eye stars carry a proper name or Bayer/Flamsteed designation,
 * so this stays a few thousand entries instead of 119k, and it ships inside the
 * snapshot so selecting a star never costs a second round trip.
 */
async function readStarLabels() {
    const rows = await knex('stars')
        .select('star_id', 'proper_name', 'bayer_flamsteed')
        .where('magnitude', '<=', STAR_CATALOG.MAX_LIMITING_MAGNITUDE)
        .where(function hasDesignation() {
            this.whereNotNull('proper_name').orWhereNotNull('bayer_flamsteed');
        });

    const labels = {};
    for (const row of rows) {
        labels[row.star_id] = row.proper_name ?? row.bayer_flamsteed;
    }
    return labels;
}

async function buildSnapshot() {
    const [metaRow, labels, stars] = await Promise.all([
        readCatalogMeta(),
        readStarLabels(),
        knex('stars')
            .select(
                'star_id',
                'ra_j2000_rad',
                'dec_j2000_rad',
                'pm_ra_rad_per_year',
                'pm_dec_rad_per_year',
                'magnitude',
                'color_index',
            )
            .orderBy([{ column: 'magnitude', order: 'asc' }, { column: 'star_id', order: 'asc' }]),
    ]);

    return encodeSnapshot(stars, {
        catalogVersion: metaRow?.catalog_version ?? null,
        sourceUrl: metaRow?.source_url ?? null,
        dataLicense: metaRow?.data_license ?? null,
        attribution: metaRow?.catalog_version
            ? `${metaRow.catalog_version} (${metaRow.data_license})`
            : null,
        generatedAt: new Date().toISOString(),
        labels,
    });
}

/**
 * The encoded blob is held per catalog generation. Serializing 119k records is
 * far too expensive to repeat per request, and unlike the JSON caches this one
 * must not be stringified, so it does not go through catalogResponseCache.
 */
async function readOrBuildSnapshot(etag) {
    if (cachedEtag === etag && cachedSnapshot !== null) {
        return cachedSnapshot;
    }
    if (inflightBuild !== null && cachedEtag === etag) {
        return inflightBuild;
    }

    cachedEtag = etag;
    cachedSnapshot = null;
    inflightBuild = buildSnapshot()
        .then((snapshot) => {
            cachedSnapshot = snapshot;
            return snapshot;
        })
        .finally(() => {
            inflightBuild = null;
        });

    return inflightBuild;
}

module.exports = {
    STAR_CATALOG,
    SNAPSHOT_CONTENT_TYPE,
    encodeSnapshot,
    readOrBuildSnapshot,
};
