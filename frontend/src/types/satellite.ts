// Backend'den gelen ham veri formatı
export interface RawSatelliteData {
    OBJECT_NAME: string;
    OBJECT_ID: string;
    EPOCH: string;
    MEAN_MOTION: number;
    ECCENTRICITY: number;
    INCLINATION: number;
    RA_OF_ASC_NODE: number;
    ARG_OF_PERICENTER: number;
    MEAN_ANOMALY: number;
    EPHEMERIS_TYPE: number;
    CLASSIFICATION_TYPE: string;
    NORAD_CAT_ID: number;
    ELEMENT_SET_NO: number;
    REV_AT_EPOCH: number;
    BSTAR: number;
    MEAN_MOTION_DOT: number;
    MEAN_MOTION_DDOT: number;
    GROUP_NAME?: string;
    line1?: string;
    line2?: string;
}

// Uygulama içinde kullanacağımız temiz veri tipi
export interface Satellite {
    id: string; // OBJECT_ID
    name: string; // OBJECT_NAME
    noradId: number; // NORAD_CAT_ID

    // Orbital Elements needed for TLE reconstruction
    epoch: string;
    meanMotion: number;
    eccentricity: number;
    inclination: number;
    raan: number; // RA_OF_ASC_NODE
    argPericenter: number; // ARG_OF_PERICENTER
    meanAnomaly: number;
    classification: string;
    bstar: number;
    meanMotionDot: number;
    meanMotionDDot: number;
    revAtEpoch: number;
    // Celestrak group the row was fetched under (latest row wins when a sat is in several).
    group?: string;
    line1?: string;
    line2?: string;
}

export interface SatelliteLiveTrack {
    latitudeDeg: number;
    longitudeDeg: number;
    altitudeKm: number;
    speedKmS: number | null;
}

export const SATELLITE_COLOR_MODES = ['default', 'inclination', 'altitude', 'group'] as const;
export type SatelliteColorMode = (typeof SATELLITE_COLOR_MODES)[number];
export const DEFAULT_SATELLITE_COLOR_MODE: SatelliteColorMode = 'inclination';
export const SATELLITE_COLOR_SCALE_MODES = ['inclination', 'altitude', 'group'] as const;
export type SatelliteColorScaleMode = (typeof SATELLITE_COLOR_SCALE_MODES)[number];

export const isSatelliteColorScaleMode = (
    mode: SatelliteColorMode,
): mode is SatelliteColorScaleMode =>
    (SATELLITE_COLOR_SCALE_MODES as readonly SatelliteColorMode[]).includes(mode);

// Mapper: Ham veriyi temiz veriye dönüştürür
export const mapSatelliteData = (raw: RawSatelliteData): Satellite => {
    return {
        id: raw.OBJECT_ID,
        name: raw.OBJECT_NAME,
        noradId: raw.NORAD_CAT_ID,
        epoch: raw.EPOCH,
        meanMotion: raw.MEAN_MOTION,
        eccentricity: raw.ECCENTRICITY,
        inclination: raw.INCLINATION,
        raan: raw.RA_OF_ASC_NODE,
        argPericenter: raw.ARG_OF_PERICENTER,
        meanAnomaly: raw.MEAN_ANOMALY,
        classification: raw.CLASSIFICATION_TYPE,
        bstar: raw.BSTAR,
        meanMotionDot: raw.MEAN_MOTION_DOT,
        meanMotionDDot: raw.MEAN_MOTION_DDOT,
        revAtEpoch: raw.REV_AT_EPOCH,
        group: raw.GROUP_NAME,
        line1: raw.line1,
        line2: raw.line2
    };
};
