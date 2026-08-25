import { EARTH_LAYER_OPTIONS, type EarthLayerMode } from './types/earth';
import { SATELLITE_COLOR_MODES, type SatelliteColorMode } from './types/satellite';

export const QUERY_DEVTOOLS = 'devtools';
export const QUERY_DEVTOOLS_VALUE = '1';
export const QUERY_DPR = 'dpr';
export const QUERY_LAYER = 'layer';
export const QUERY_COLOR = 'color';

export const PRESERVED_DEBUG_QUERY_KEYS = [
    QUERY_DEVTOOLS,
    QUERY_DPR,
    QUERY_LAYER,
    QUERY_COLOR,
] as const;

const EARTH_LAYER_IDS = new Set<string>(EARTH_LAYER_OPTIONS.map((layer) => layer.id));
const SATELLITE_COLOR_IDS = new Set<string>(SATELLITE_COLOR_MODES);

const searchParamsFrom = (search: string): URLSearchParams =>
    new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);

const currentSearch = (): string =>
    typeof window === 'undefined' ? '' : window.location.search;

export const isDeveloperToolsQueryEnabled = (search: string = currentSearch()): boolean =>
    searchParamsFrom(search).get(QUERY_DEVTOOLS) === QUERY_DEVTOOLS_VALUE;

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

export const copyDebugQueryParams = (fromSearch: string, into: URLSearchParams): void => {
    const from = searchParamsFrom(fromSearch);
    for (const key of PRESERVED_DEBUG_QUERY_KEYS) {
        const value = from.get(key);
        if (value != null && value !== '') {
            into.set(key, value);
        }
    }
};
