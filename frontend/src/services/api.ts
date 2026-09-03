import axios from 'axios';
import type { RawSatelliteData } from '../types/satellite';
import type { Transmitter } from '../types/transmitter';
import type { StarSearchRow } from '../types/celestial';

/**
 * Relative /api uses the Vite proxy in web/dev, so a phone on LAN only needs
 * port 5173. Capacitor native builds (`vite --mode native` / `.env.native`) set
 * an absolute HTTPS VITE_API_BASE_URL because the WebView has no reverse proxy.
 */
const DEFAULT_API_BASE_URL = '/api';

const api = axios.create({
    baseURL: import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL,
    headers: {
        'Content-Type': 'application/json',
    },
});

export interface SatelliteGroupInfo {
    name: string;
    satellite_count: number;
}

export const getSatelliteGroups = () =>
    api.get<{ groups: SatelliteGroupInfo[] }>('/satellite/groups');

export const getSatelliteList = (groups?: string | string[]) => {
    if (groups == null) {
        return api.get('/satellite/list');
    }

    const groupList = (Array.isArray(groups) ? groups : [groups]).filter(Boolean);
    if (groupList.length === 0) {
        return api.get('/satellite/list');
    }

    const params = new URLSearchParams();
    for (const group of groupList) {
        params.append('group', group);
    }

    return api.get(`/satellite/list?${params.toString()}`);
};

export const searchSatellites = (query: string) => {
    const params = new URLSearchParams();
    params.set('q', query.trim());
    return api.get<{ satellites: RawSatelliteData[]; total: number }>(`/satellite/list?${params.toString()}`);
};

export const getSatelliteByNorad = (satId: number | string) =>
    api.get<{ satellite: RawSatelliteData }>('/satellite/get', {
        params: { sat_id: satId },
    });

export const getSatelliteTransmitters = (noradId: number, signal?: AbortSignal) =>
    api.get<{ transmitters: Transmitter[] }>('/satellite/transmitters', {
        params: { sat_id: noradId },
        signal,
    });

/**
 * Versioned binary render snapshot of the star catalog. It is fetched once and
 * decoded into typed arrays; the catalog is deliberately not bundled, so the
 * app ships without ~3 MB of astrometry it may never need.
 */
export const getStarCatalog = (signal?: AbortSignal) =>
    api.get<ArrayBuffer>('/stars/catalog', {
        responseType: 'arraybuffer',
        signal,
    });

export const searchStars = (query: string, signal?: AbortSignal) =>
    api.get<{ stars: StarSearchRow[] }>('/stars/search', {
        params: { q: query.trim() },
        signal,
    });

export interface GeoIpLookup {
    state: boolean;
    latitude?: number;
    longitude?: number;
}

export const getGeoIp = () => api.get<GeoIpLookup>('/geoip');

export default api;
