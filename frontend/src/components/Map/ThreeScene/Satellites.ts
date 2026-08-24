import * as THREE from 'three';
// @ts-ignore
import * as satellite from 'satellite.js';
import { getTLE } from '../../../utils/tle';
import { geodeticToSceneCoords, getOrbitalPeriodMinutes, RADIANS_TO_DEGREES } from '../../../utils/orbit';
import { CONFIG } from '../../../config';
import type { Satellite, SatelliteLiveTrack } from '../../../types/satellite';

const createSatellitePointMap = (): THREE.DataTexture => {
    const size = CONFIG.SATELLITE.POINT_MAP_SIZE;
    const data = new Uint8Array(size * size * 4);
    const center = (size - 1) * 0.5;
    const radius = size * 0.5;
    const coreRatio = CONFIG.SATELLITE.POINT_MAP_CORE_RATIO;
    const CHANNEL_MAX = 255;

    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const dx = x - center;
            const dy = y - center;
            const dist = Math.sqrt(dx * dx + dy * dy) / radius;
            let alpha = 0;
            if (dist <= coreRatio) {
                alpha = 1;
            } else if (dist < 1) {
                alpha = 1 - (dist - coreRatio) / (1 - coreRatio);
            }
            const index = (y * size + x) * 4;
            data[index] = CHANNEL_MAX;
            data[index + 1] = CHANNEL_MAX;
            data[index + 2] = CHANNEL_MAX;
            data[index + 3] = Math.round(alpha * CHANNEL_MAX);
        }
    }

    const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    texture.needsUpdate = true;
    texture.colorSpace = THREE.NoColorSpace;
    return texture;
};

export interface SatelliteEntry {
    satId: string;
    noradId: number;
    position?: THREE.Vector3 | null;
}

export interface SatellitePoints {
    points: THREE.Points;
    positions: Float32Array;
    satelliteData: SatelliteEntry[];
}

export const createSatellites = (satellites: Satellite[]): SatellitePoints => {
    const count = satellites.length;
    const satelliteData = satellites.map(s => ({ satId: s.id, noradId: s.noradId }));
    const positions = new Float32Array(count * 3);

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 10);

    // WebGPU point-list primitives are 1px; size/map/sizeAttenuation apply on the WebGL fallback.
    const material = new THREE.PointsMaterial({
        color: CONFIG.SATELLITE.COLOR,
        size: CONFIG.SATELLITE.POINT_SIZE,
        map: createSatellitePointMap(),
        sizeAttenuation: CONFIG.SATELLITE.SIZE_ATTENUATION,
        alphaTest: CONFIG.SATELLITE.POINT_ALPHA_TEST,
        transparent: false,
        opacity: CONFIG.SATELLITE.OPACITY,
        depthTest: true,
        depthWrite: true,
        toneMapped: CONFIG.SATELLITE.TONE_MAPPED,
        blending: THREE.NormalBlending,
    });

    const points = new THREE.Points(geometry, material);
    points.name = 'Satellites';
    points.frustumCulled = true;
    points.renderOrder = CONFIG.SATELLITE.RENDER_ORDER;

    return { points, positions, satelliteData };
};

export const readSatellitePosition = (
    positions: Float32Array,
    index: number,
    target: THREE.Vector3,
): THREE.Vector3 => {
    const idx = index * 3;
    return target.set(positions[idx], positions[idx + 1], positions[idx + 2]);
};

export const createOrbit = (satelliteObj: Satellite): THREE.Line | null => {
    if (!satelliteObj) return null;

    const { line1, line2 } = getTLE(satelliteObj);
    let satrec;
    try {
        satrec = satellite.twoline2satrec(line1, line2);
    } catch (e) {
        return null;
    }

    const orbitPoints: THREE.Vector3[] = [];
    const now = new Date();
    const referenceGmst = satellite.gstime(now);

    const orbitalPeriodMinutes = getOrbitalPeriodMinutes(satrec.no);
    const segments = CONFIG.ORBIT.SEGMENTS;

    for (let i = 0; i <= segments; i++) {
        const minuteOffset = (i / segments) * orbitalPeriodMinutes * CONFIG.ORBIT.PREDICTION_MULTIPLIER;
        const timeStep = new Date(now.getTime() + minuteOffset * 60000);

        const positionAndVelocity = satellite.propagate(satrec, timeStep);
        if (!positionAndVelocity) continue;
        const positionEci = positionAndVelocity.position;

        if (positionEci && typeof positionEci !== 'boolean') {
            const geodetic = satellite.eciToGeodetic(positionEci, referenceGmst);
            const { x, y, z } = geodeticToSceneCoords(geodetic);
            orbitPoints.push(new THREE.Vector3(x, y, z));
        }
    }

    if (orbitPoints.length === 0) return null;

    const geometry = new THREE.BufferGeometry().setFromPoints(orbitPoints);
    const material = new THREE.LineBasicMaterial({
        color: CONFIG.ORBIT.COLOR,
        transparent: true,
        opacity: CONFIG.ORBIT.OPACITY,
        depthTest: true,
        depthWrite: false,
        toneMapped: CONFIG.ORBIT.TONE_MAPPED,
    });

    const line = new THREE.Line(geometry, material);
    line.renderOrder = CONFIG.ORBIT.RENDER_ORDER;
    return line;
};

export const propagateSelectedLiveTrack = (
    satelliteObj: Satellite,
    when: Date = new Date(),
): SatelliteLiveTrack | null => {
    const { line1, line2 } = getTLE(satelliteObj);
    let satrec;
    try {
        satrec = satellite.twoline2satrec(line1, line2);
    } catch {
        return null;
    }

    const gmst = satellite.gstime(when);
    const positionAndVelocity = satellite.propagate(satrec, when);
    if (!positionAndVelocity || !positionAndVelocity.position) {
        return null;
    }

    const positionEci = positionAndVelocity.position;
    if (!positionEci || typeof positionEci === 'boolean') {
        return null;
    }

    const geodetic = satellite.eciToGeodetic(positionEci, gmst);
    const velocityEci = positionAndVelocity.velocity;
    let speedKmS: number | null = null;
    if (velocityEci && typeof velocityEci !== 'boolean') {
        const { x, y, z } = velocityEci;
        if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
            speedKmS = Math.sqrt(x * x + y * y + z * z);
        }
    }

    return {
        latitudeDeg: geodetic.latitude * RADIANS_TO_DEGREES,
        longitudeDeg: geodetic.longitude * RADIANS_TO_DEGREES,
        altitudeKm: geodetic.height,
        speedKmS,
    };
};
