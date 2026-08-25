import axios from 'axios';
import type { RawSatelliteData } from '../types/satellite';

const api = axios.create({
    baseURL: import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:5001/api',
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

export interface GeoIpLookup {
    state: boolean;
    latitude?: number;
    longitude?: number;
}

export const getGeoIp = () => api.get<GeoIpLookup>('/geoip');

export default api;
