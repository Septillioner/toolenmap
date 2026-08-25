import * as THREE from 'three';
// @ts-ignore
import * as satellite from 'satellite.js';
// @ts-ignore
import { PointsNodeMaterial, Sprite } from 'three/webgpu';
// @ts-ignore
import { float, instancedDynamicBufferAttribute, shapeCircle } from 'three/tsl';
import { getTLE } from '../../../utils/tle';
import { geodeticToSceneCoords, getOrbitalPeriodMinutes, RADIANS_TO_DEGREES } from '../../../utils/orbit';
import { CONFIG } from '../../../config';
import {
    DEFAULT_SATELLITE_COLOR_MODE,
    type Satellite,
    type SatelliteColorMode,
    type SatelliteLiveTrack,
} from '../../../types/satellite';
import {
    SATELLITE_COLOR_COMPONENTS,
    SATELLITE_INSTANCE_COLOR_TSL_TYPE,
    writeSatellitePointColors,
} from './satellitePointColor';

const SATELLITE_DOT_MATERIAL_COLOR = 0xffffff;
const SATELLITE_INSTANCE_POSITION_TSL_TYPE = 'vec3';

const SATELLITE_BOUNDS_RADIUS = 10;
const SATELLITES_GROUP_NAME = 'Satellites';
const SATELLITES_PICK_NAME = 'SatellitesPick';
const SATELLITES_DOTS_NAME = 'SatellitesDots';
const SATELLITE_DOT_ALPHA_TEST = 0.5;

export interface SatelliteEntry {
    satId: string;
    noradId: number;
    position?: THREE.Vector3 | null;
}

export interface SatellitePoints {
    group: THREE.Group;
    points: THREE.Points;
    dots: Sprite;
    positions: Float32Array;
    colors: Float32Array;
    instancePositions: THREE.InstancedBufferAttribute;
    instanceColors: THREE.InstancedBufferAttribute;
    satelliteData: SatelliteEntry[];
}

export const createSatellites = (
    satellites: Satellite[],
    colorMode: SatelliteColorMode = DEFAULT_SATELLITE_COLOR_MODE,
): SatellitePoints => {
    const count = satellites.length;
    const satelliteData = satellites.map(s => ({ satId: s.id, noradId: s.noradId }));
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * SATELLITE_COLOR_COMPONENTS);
    writeSatellitePointColors(colors, colorMode, satellites, positions);

    const pickPositions = new THREE.BufferAttribute(positions, 3);
    pickPositions.setUsage(THREE.DynamicDrawUsage);

    const instancePositions = new THREE.InstancedBufferAttribute(positions, 3);
    instancePositions.setUsage(THREE.DynamicDrawUsage);
    instancePositions.needsUpdate = true;

    const instanceColors = new THREE.InstancedBufferAttribute(colors, SATELLITE_COLOR_COMPONENTS);
    instanceColors.setUsage(THREE.DynamicDrawUsage);
    instanceColors.needsUpdate = true;

    const pickGeometry = new THREE.BufferGeometry();
    pickGeometry.setAttribute('position', pickPositions);
    pickGeometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), SATELLITE_BOUNDS_RADIUS);

    // Hidden pick layer: raycast uses CSS-px HOVER/CLICK pick radii (world at camera distance).
    const pickMaterial = new THREE.PointsMaterial({
        color: CONFIG.SATELLITE.COLOR,
        size: CONFIG.SATELLITE.PICK_POINT_SIZE,
        sizeAttenuation: CONFIG.SATELLITE.SIZE_ATTENUATION,
        transparent: false,
        opacity: CONFIG.SATELLITE.OPACITY,
        depthTest: true,
        depthWrite: true,
        toneMapped: CONFIG.SATELLITE.TONE_MAPPED,
        blending: THREE.NormalBlending,
    });

    const points = new THREE.Points(pickGeometry, pickMaterial);
    points.name = SATELLITES_PICK_NAME;
    points.visible = false;
    points.frustumCulled = false;

    const dotsMaterial = new PointsNodeMaterial({
        color: SATELLITE_DOT_MATERIAL_COLOR,
        colorNode: instancedDynamicBufferAttribute(instanceColors, SATELLITE_INSTANCE_COLOR_TSL_TYPE),
        opacityNode: shapeCircle(),
        positionNode: instancedDynamicBufferAttribute(instancePositions, SATELLITE_INSTANCE_POSITION_TSL_TYPE),
        sizeNode: float(CONFIG.SATELLITE.POINT_SIZE),
        sizeAttenuation: CONFIG.SATELLITE.SIZE_ATTENUATION,
        alphaToCoverage: true,
        alphaTest: SATELLITE_DOT_ALPHA_TEST,
        transparent: false,
        opacity: CONFIG.SATELLITE.OPACITY,
        depthTest: true,
        depthWrite: true,
        toneMapped: CONFIG.SATELLITE.TONE_MAPPED,
    });

    const dots = new Sprite(dotsMaterial);
    dots.name = SATELLITES_DOTS_NAME;
    dots.count = count;
    dots.frustumCulled = false;
    dots.renderOrder = CONFIG.SATELLITE.RENDER_ORDER;

    const group = new THREE.Group();
    group.name = SATELLITES_GROUP_NAME;
    group.add(dots);
    group.add(points);

    return {
        group,
        points,
        dots,
        positions,
        colors,
        instancePositions,
        instanceColors,
        satelliteData,
    };
};

export const disposeSatellites = (scene: THREE.Scene, satellites: SatellitePoints): void => {
    scene.remove(satellites.group);
    satellites.points.geometry.dispose();
    const pickMaterial = satellites.points.material;
    if (Array.isArray(pickMaterial)) {
        pickMaterial.forEach((material) => material.dispose());
    } else {
        pickMaterial.dispose();
    }
    satellites.dots.material.dispose();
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
