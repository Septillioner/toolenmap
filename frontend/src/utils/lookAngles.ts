import * as satellite from 'satellite.js';
import type { GeodeticLocation } from 'satellite.js';
import type { ObserverLocation } from '../components/Map/ThreeScene/tools/types';
import {
    RADIANS_TO_DEGREES,
    sceneCoordsToGeodetic,
    type GeodeticPosition,
    type SceneCoords,
} from './orbit';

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

const observerGeodeticScratch: GeodeticLocation = {
    latitude: 0,
    longitude: 0,
    height: 0,
};
const satGeodeticScratch: GeodeticPosition = {
    latitude: 0,
    longitude: 0,
    height: 0,
};
const satEcfScratch: EcefKm = { x: 0, y: 0, z: 0 };
const observerLocationScratch: ObserverLocation = { lat: 0, lng: 0, altM: 0 };
const lookResultScratch: TopocentricLook = {
    azimuthDeg: 0,
    elevationDeg: 0,
    rangeKm: 0,
};

const fillObserverGeodetic = (observer: ObserverLocation): GeodeticLocation => {
    observerGeodeticScratch.latitude = satellite.degreesToRadians(observer.lat);
    observerGeodeticScratch.longitude = satellite.degreesToRadians(observer.lng);
    observerGeodeticScratch.height = observer.altM / METERS_PER_KM;
    return observerGeodeticScratch;
};

export const lookAnglesFromEcf = (
    observer: ObserverLocation,
    satelliteEcf: EcefKm,
): TopocentricLook | null => {
    const lookAngles = satellite.ecfToLookAngles(fillObserverGeodetic(observer), satelliteEcf);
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
    lookResultScratch.azimuthDeg = wrappedAzimuth;
    lookResultScratch.elevationDeg = elevationDeg;
    lookResultScratch.rangeKm = rangeKm;
    return lookResultScratch;
};

export const surfaceObserverFromEarthPickLocal = (
    local: SceneCoords,
    altM: number,
): ObserverLocation => {
    sceneCoordsToGeodetic(local, satGeodeticScratch);
    observerLocationScratch.lat = satGeodeticScratch.latitude * RADIANS_TO_DEGREES;
    observerLocationScratch.lng = satGeodeticScratch.longitude * RADIANS_TO_DEGREES;
    observerLocationScratch.altM = altM;
    return observerLocationScratch;
};

export const lookAnglesFromEarthPickLocal = (
    observer: ObserverLocation,
    satLocal: SceneCoords,
): TopocentricLook | null => {
    sceneCoordsToGeodetic(satLocal, satGeodeticScratch);
    const satelliteEcf = satellite.geodeticToEcf(satGeodeticScratch);
    satEcfScratch.x = satelliteEcf.x;
    satEcfScratch.y = satelliteEcf.y;
    satEcfScratch.z = satelliteEcf.z;
    return lookAnglesFromEcf(observer, satEcfScratch);
};
