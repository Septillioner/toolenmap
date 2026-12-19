import sharedConstants from '@shared/constants.json';

/**
 * Reader for the backend's binary star snapshot.
 *
 * The layout is documented in `backend/src/starCatalogSnapshot.js`, which is the
 * only writer; `shared/constants.json` STAR_CATALOG holds the numbers both sides
 * agree on. Records arrive sorted by ascending magnitude, which is what makes
 * the render LOD a draw count rather than a per-frame filter.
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

export interface StarCatalogMetadata {
    catalogVersion: string | null;
    sourceUrl: string | null;
    dataLicense: string | null;
    attribution: string | null;
    /** Star id to designation, for the naked-eye stars that have one. */
    labels: Record<string, string>;
}

export interface StarCatalog {
    starCount: number;
    epochJulianYear: number;
    metadata: StarCatalogMetadata;
    /** HYG catalog ids, parallel to every other array. */
    starIds: Uint32Array;
    raJ2000Rad: Float32Array;
    decJ2000Rad: Float32Array;
    pmRaRadPerYear: Float32Array;
    pmDecRadPerYear: Float32Array;
    /** Ascending; the sort key behind the render LOD. */
    magnitudes: Float32Array;
    /** B-V, or NaN where the catalog has no colour. */
    colorIndices: Float32Array;
}

export class StarCatalogFormatError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'StarCatalogFormatError';
    }
}

const readMagic = (bytes: Uint8Array): string =>
    String.fromCharCode(...bytes.subarray(0, MAGIC_BYTES));

const alignUp = (value: number): number =>
    Math.ceil(value / ALIGNMENT_BYTES) * ALIGNMENT_BYTES;

const parseMetadata = (raw: string): StarCatalogMetadata => {
    try {
        const parsed = JSON.parse(raw) as Partial<StarCatalogMetadata>;
        return {
            catalogVersion: parsed.catalogVersion ?? null,
            sourceUrl: parsed.sourceUrl ?? null,
            dataLicense: parsed.dataLicense ?? null,
            attribution: parsed.attribution ?? null,
            labels: parsed.labels ?? {},
        };
    } catch {
        return {
            catalogVersion: null,
            sourceUrl: null,
            dataLicense: null,
            attribution: null,
            labels: {},
        };
    }
};

export const decodeStarCatalog = (buffer: ArrayBuffer): StarCatalog => {
    if (buffer.byteLength < STAR_CATALOG.HEADER_BYTES) {
        throw new StarCatalogFormatError('Star snapshot is shorter than its header');
    }

    const bytes = new Uint8Array(buffer);
    const view = new DataView(buffer);

    const magic = readMagic(bytes);
    if (magic !== STAR_CATALOG.MAGIC_ASCII) {
        throw new StarCatalogFormatError(`Star snapshot magic mismatch: ${magic}`);
    }

    const schemaVersion = view.getUint16(OFFSET_SCHEMA_VERSION, LITTLE_ENDIAN);
    if (schemaVersion !== STAR_CATALOG.SCHEMA_VERSION) {
        throw new StarCatalogFormatError(
            `Star snapshot schema ${schemaVersion} is not the supported ${STAR_CATALOG.SCHEMA_VERSION}`,
        );
    }

    const recordBytes = view.getUint16(OFFSET_RECORD_BYTES, LITTLE_ENDIAN);
    if (recordBytes !== STAR_CATALOG.RECORD_BYTES) {
        throw new StarCatalogFormatError(`Star snapshot record size ${recordBytes} is unsupported`);
    }

    const starCount = view.getUint32(OFFSET_STAR_COUNT, LITTLE_ENDIAN);
    const metaByteLength = view.getUint32(OFFSET_META_LENGTH, LITTLE_ENDIAN);
    const epochJulianYear = view.getFloat64(OFFSET_EPOCH_JULIAN_YEAR, LITTLE_ENDIAN);

    const recordsOffset = STAR_CATALOG.HEADER_BYTES + alignUp(metaByteLength);
    if (buffer.byteLength < recordsOffset + starCount * recordBytes) {
        throw new StarCatalogFormatError('Star snapshot is truncated');
    }

    const metadata = parseMetadata(
        new TextDecoder().decode(
            bytes.subarray(STAR_CATALOG.HEADER_BYTES, STAR_CATALOG.HEADER_BYTES + metaByteLength),
        ),
    );

    const starIds = new Uint32Array(starCount);
    const raJ2000Rad = new Float32Array(starCount);
    const decJ2000Rad = new Float32Array(starCount);
    const pmRaRadPerYear = new Float32Array(starCount);
    const pmDecRadPerYear = new Float32Array(starCount);
    const magnitudes = new Float32Array(starCount);
    const colorIndices = new Float32Array(starCount);

    for (let i = 0; i < starCount; i++) {
        const offset = recordsOffset + i * recordBytes;
        starIds[i] = view.getUint32(offset + RECORD_OFFSET_STAR_ID, LITTLE_ENDIAN);
        raJ2000Rad[i] = view.getFloat32(offset + RECORD_OFFSET_RA, LITTLE_ENDIAN);
        decJ2000Rad[i] = view.getFloat32(offset + RECORD_OFFSET_DEC, LITTLE_ENDIAN);
        pmRaRadPerYear[i] = view.getFloat32(offset + RECORD_OFFSET_PM_RA, LITTLE_ENDIAN);
        pmDecRadPerYear[i] = view.getFloat32(offset + RECORD_OFFSET_PM_DEC, LITTLE_ENDIAN);
        magnitudes[i] = view.getInt16(offset + RECORD_OFFSET_MAGNITUDE, LITTLE_ENDIAN)
            / STAR_CATALOG.MAGNITUDE_SCALE;
        const rawColorIndex = view.getInt16(offset + RECORD_OFFSET_COLOR_INDEX, LITTLE_ENDIAN);
        colorIndices[i] = rawColorIndex === STAR_CATALOG.COLOR_INDEX_MISSING
            ? Number.NaN
            : rawColorIndex / STAR_CATALOG.COLOR_INDEX_SCALE;
    }

    return {
        starCount,
        epochJulianYear,
        metadata,
        starIds,
        raJ2000Rad,
        decJ2000Rad,
        pmRaRadPerYear,
        pmDecRadPerYear,
        magnitudes,
        colorIndices,
    };
};

/** Index of the first star fainter than `limitingMagnitude` == the draw count. */
export const starCountBrighterThan = (
    magnitudes: Float32Array,
    limitingMagnitude: number,
): number => {
    let low = 0;
    let high = magnitudes.length;
    while (low < high) {
        const middle = (low + high) >>> 1;
        if (magnitudes[middle] <= limitingMagnitude) {
            low = middle + 1;
        } else {
            high = middle;
        }
    }
    return low;
};

/** Catalog slot for a star id. Slot order is a render detail, ids are stable. */
export const starSlotById = (starIds: Uint32Array, starId: number): number => {
    for (let i = 0; i < starIds.length; i++) {
        if (starIds[i] === starId) {
            return i;
        }
    }
    return -1;
};
