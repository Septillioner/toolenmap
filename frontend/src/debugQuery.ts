import { EARTH_LAYER_OPTIONS, type EarthLayerMode } from './types/earth';
import { SATELLITE_COLOR_MODES, type SatelliteColorMode } from './types/satellite';

export const QUERY_DEVTOOLS = 'devtools';
export const QUERY_DEVTOOLS_VALUE = '1';
export const QUERY_DPR = 'dpr';
export const QUERY_LAYER = 'layer';
export const QUERY_COLOR = 'color';
export const QUERY_OBS = 'obs';

export const PRESERVED_DEBUG_QUERY_KEYS = [
    QUERY_DEVTOOLS,
    QUERY_DPR,
    QUERY_LAYER,
    QUERY_COLOR,
    QUERY_OBS,
] as const;

const OBS_PARTS = 2;
const OBS_LATITUDE_MIN_DEG = -90;
const OBS_LATITUDE_MAX_DEG = 90;
const OBS_LONGITUDE_MIN_DEG = -180;
const OBS_LONGITUDE_MAX_DEG = 180;
const VITE_ENABLE_DEVTOOLS_TRUE = 'true';

export interface DebugObserver {
    lat: number;
    lng: number;
}

const EARTH_LAYER_IDS = new Set<string>(EARTH_LAYER_OPTIONS.map((layer) => layer.id));
const SATELLITE_COLOR_IDS = new Set<string>(SATELLITE_COLOR_MODES);

const searchParamsFrom = (search: string): URLSearchParams =>
    new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);

const currentSearch = (): string =>
    typeof window === 'undefined' ? '' : window.location.search;

const isViteDevtoolsEnvEnabled = (): boolean =>
    import.meta.env.VITE_ENABLE_DEVTOOLS === VITE_ENABLE_DEVTOOLS_TRUE;

/** DEV always; production only when VITE_ENABLE_DEVTOOLS=true (measurement builds). */
export const areDeveloperToolsAllowed = (): boolean =>
    import.meta.env.DEV || isViteDevtoolsEnvEnabled();

export const isDeveloperToolsQueryEnabled = (search: string = currentSearch()): boolean => {
    if (!areDeveloperToolsAllowed()) {
        return false;
    }
    return searchParamsFrom(search).get(QUERY_DEVTOOLS) === QUERY_DEVTOOLS_VALUE;
};

const measurementQueriesAllowed = (search: string): boolean =>
    import.meta.env.DEV || isDeveloperToolsQueryEnabled(search);

export const readDebugPixelRatio = (search: string = currentSearch()): number | null => {
    if (!measurementQueriesAllowed(search)) {
        return null;
    }
    const raw = searchParamsFrom(search).get(QUERY_DPR);
    if (raw == null || raw.trim() === '') {
        return null;
    }
    const value = Number.parseFloat(raw);
    if (!Number.isFinite(value) || value <= 0) {
        return null;
    }
    return value;
};

export const readDebugEarthLayer = (search: string = currentSearch()): EarthLayerMode | null => {
    if (!measurementQueriesAllowed(search)) {
        return null;
    }
    const raw = searchParamsFrom(search).get(QUERY_LAYER);
    if (raw == null || !EARTH_LAYER_IDS.has(raw)) {
        return null;
    }
    return raw as EarthLayerMode;
};

export const readDebugColorMode = (search: string = currentSearch()): SatelliteColorMode | null => {
    if (!measurementQueriesAllowed(search)) {
        return null;
    }
    const raw = searchParamsFrom(search).get(QUERY_COLOR);
    if (raw == null || !SATELLITE_COLOR_IDS.has(raw)) {
        return null;
    }
    return raw as SatelliteColorMode;
};

export const readDebugObserver = (search: string = currentSearch()): DebugObserver | null => {
    if (!measurementQueriesAllowed(search)) {
        return null;
    }
    const raw = searchParamsFrom(search).get(QUERY_OBS);
    if (raw == null || raw.trim() === '') {
        return null;
    }
    const parts = raw.split(',');
    if (parts.length !== OBS_PARTS) {
        return null;
    }
    const lat = Number.parseFloat(parts[0]);
    const lng = Number.parseFloat(parts[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        return null;
    }
    if (lat < OBS_LATITUDE_MIN_DEG || lat > OBS_LATITUDE_MAX_DEG) {
        return null;
    }
    if (lng < OBS_LONGITUDE_MIN_DEG || lng > OBS_LONGITUDE_MAX_DEG) {
        return null;
    }
    return { lat, lng };
};

export const copyDebugQueryParams = (fromSearch: string, into: URLSearchParams): void => {
    if (!areDeveloperToolsAllowed()) {
        return;
    }
    const from = searchParamsFrom(fromSearch);
    for (const key of PRESERVED_DEBUG_QUERY_KEYS) {
        const value = from.get(key);
        if (value != null && value !== '') {
            into.set(key, value);
        }
    }
};
