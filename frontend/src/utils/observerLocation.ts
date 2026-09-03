import { CONFIG } from '../config';
import { getGeoIp } from '../services/api';
import type { ObserverSource } from '../components/Map/ThreeScene/tools/types';
import { isNativePlatform } from './nativePlatform';

export const OBSERVER_COORD_DECIMALS = 4;

export const formatObserverCoordinates = (lat: number, lng: number): string =>
    `${lat.toFixed(OBSERVER_COORD_DECIMALS)}°, ${lng.toFixed(OBSERVER_COORD_DECIMALS)}°`;

export interface ObserverCoordinates {
    lat: number;
    lng: number;
    altM: number;
    source: Extract<ObserverSource, 'geolocation' | 'geoip'>;
}

const isFiniteNumber = (value: unknown): value is number =>
    typeof value === 'number' && Number.isFinite(value);

const toObserverCoordinates = (
    latitude: number,
    longitude: number,
    altitude: number | null | undefined,
): ObserverCoordinates => ({
    lat: latitude,
    lng: longitude,
    altM: isFiniteNumber(altitude) ? altitude : CONFIG.TOOLS.DEFAULT_OBSERVER_ALT_M,
    source: 'geolocation',
});

const readNativeGeolocation = async (): Promise<ObserverCoordinates | null> => {
    try {
        const { Geolocation } = await import('@capacitor/geolocation');
        const permission = await Geolocation.checkPermissions();
        let status = permission.location;
        if (status === 'prompt' || status === 'prompt-with-rationale') {
            const requested = await Geolocation.requestPermissions();
            status = requested.location;
        }
        if (status !== 'granted') {
            return null;
        }
        const position = await Geolocation.getCurrentPosition({
            enableHighAccuracy: CONFIG.TOOLS.GEOLOCATION_ENABLE_HIGH_ACCURACY,
            timeout: CONFIG.TOOLS.GEOLOCATION_TIMEOUT_MS,
            maximumAge: CONFIG.TOOLS.GEOLOCATION_MAXIMUM_AGE_MS,
        });
        return toObserverCoordinates(
            position.coords.latitude,
            position.coords.longitude,
            position.coords.altitude,
        );
    } catch {
        return null;
    }
};

const readBrowserGeolocation = (): Promise<ObserverCoordinates | null> => {
    if (typeof window !== 'undefined' && !window.isSecureContext) {
        // HTTP / insecure context: skip geolocation timeout and fall through to GeoIP.
        return Promise.resolve(null);
    }
    if (!navigator.geolocation) {
        return Promise.resolve(null);
    }

    return new Promise((resolve) => {
        navigator.geolocation.getCurrentPosition(
            (position) => {
                resolve(toObserverCoordinates(
                    position.coords.latitude,
                    position.coords.longitude,
                    position.coords.altitude,
                ));
            },
            () => {
                resolve(null);
            },
            {
                enableHighAccuracy: CONFIG.TOOLS.GEOLOCATION_ENABLE_HIGH_ACCURACY,
                timeout: CONFIG.TOOLS.GEOLOCATION_TIMEOUT_MS,
                maximumAge: CONFIG.TOOLS.GEOLOCATION_MAXIMUM_AGE_MS,
            },
        );
    });
};

const readDeviceGeolocation = async (): Promise<ObserverCoordinates | null> => {
    if (isNativePlatform()) {
        const fromNative = await readNativeGeolocation();
        if (fromNative) {
            return fromNative;
        }
    }
    return readBrowserGeolocation();
};

const readGeoIpLocation = async (): Promise<ObserverCoordinates | null> => {
    try {
        const response = await getGeoIp();
        const payload = response.data;
        if (!payload?.state || !isFiniteNumber(payload.latitude) || !isFiniteNumber(payload.longitude)) {
            return null;
        }
        return {
            lat: payload.latitude,
            lng: payload.longitude,
            altM: CONFIG.TOOLS.DEFAULT_OBSERVER_ALT_M,
            source: 'geoip',
        };
    } catch {
        return null;
    }
};

export const requestObserverCoordinates = async (): Promise<ObserverCoordinates | null> => {
    const fromDevice = await readDeviceGeolocation();
    if (fromDevice) {
        return fromDevice;
    }
    return readGeoIpLocation();
};
