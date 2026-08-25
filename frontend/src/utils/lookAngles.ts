import * as satellite from 'satellite.js';
import type { GeodeticLocation } from 'satellite.js';
import type { ObserverLocation } from '../components/Map/ThreeScene/tools/types';
import { RADIANS_TO_DEGREES, sceneCoordsToGeodetic, type SceneCoords } from './orbit';

const METERS_PER_KM = 1000;
const LOOK_AZIMUTH_MAX_DEG = 360;
const ECEF_LENGTH_EPSILON_KM = 1e-6;

export interface EcefKm {
    x: number;
    y: number;
    z: number;
}

export interface TopocentricLook {
    azimuthDeg: number;
    elevationDeg: number;
    rangeKm: number;
}

const observerToGeodetic = (observer: ObserverLocation): GeodeticLocation => ({
    latitude: satellite.degreesToRadians(observer.lat),
    longitude: satellite.degreesToRadians(observer.lng),
    height: observer.altM / METERS_PER_KM,
});

export const lookAnglesFromEcf = (
    observer: ObserverLocation,
    satelliteEcf: EcefKm,
): TopocentricLook | null => {
    const lookAngles = satellite.ecfToLookAngles(observerToGeodetic(observer), satelliteEcf);
    const rangeKm = lookAngles.rangeSat;
    if (!Number.isFinite(rangeKm) || rangeKm < ECEF_LENGTH_EPSILON_KM) {
        return null;
    }

    const elevationDeg = lookAngles.elevation * RADIANS_TO_DEGREES;
    const azimuthDeg = lookAngles.azimuth * RADIANS_TO_DEGREES;
    if (!Number.isFinite(elevationDeg) || !Number.isFinite(azimuthDeg)) {
        return null;
    }

    const wrappedAzimuth = ((azimuthDeg % LOOK_AZIMUTH_MAX_DEG) + LOOK_AZIMUTH_MAX_DEG) % LOOK_AZIMUTH_MAX_DEG;
    return {
        azimuthDeg: wrappedAzimuth,
        elevationDeg,
        rangeKm,
    };
};

export const surfaceObserverFromEarthPickLocal = (
    local: SceneCoords,
    altM: number,
): ObserverLocation => {
    const geodetic = sceneCoordsToGeodetic(local);
    return {
        lat: geodetic.latitude * RADIANS_TO_DEGREES,
        lng: geodetic.longitude * RADIANS_TO_DEGREES,
        altM,
    };
};

export const lookAnglesFromEarthPickLocal = (
    observer: ObserverLocation,
    satLocal: SceneCoords,
): TopocentricLook | null => {
    const geodetic = sceneCoordsToGeodetic(satLocal);
    const satelliteEcf = satellite.geodeticToEcf({
        latitude: geodetic.latitude,
        longitude: geodetic.longitude,
        height: geodetic.height,
    });
    return lookAnglesFromEcf(observer, satelliteEcf);
};
