import * as THREE from 'three';
// @ts-ignore
import * as satellite from 'satellite.js';
// @ts-ignore
import { LineDashedNodeMaterial, PointsNodeMaterial, Sprite } from 'three/webgpu';
// @ts-ignore
import { float, instancedDynamicBufferAttribute, shapeCircle } from 'three/tsl';
import { getTLE } from '../../../utils/tle';
import { RADIANS_TO_DEGREES } from '../../../utils/orbit';
import { earthPickGroupLocalToWorld } from './earth/createEarth';
import { ORBIT_POSITION_COMPONENTS, sampleOrbitScenePoints } from '../../../utils/orbitSampling';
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
const MIN_ORBIT_LINE_POINTS = 2;
const SELECTED_ORBIT_NAME = 'SelectedOrbit';
const SELECTED_ORBIT_GLEAM_NAME = 'SelectedOrbitGleam';
const ORBIT_GLEAM_LENGTH_KEY = 'orbitGleamLength';
const ORBIT_GLEAM_STARTED_MS_KEY = 'orbitGleamStartedAtMs';
const GLEAM_MIN_ORBIT_LENGTH = 1e-6;
const MS_PER_SECOND = 1000;
const skipOrbitRaycast: THREE.Object3D['raycast'] = () => {};

interface OrbitGleamMaterial extends THREE.Material {
    dashOffset: number;
}

const disposeLineMaterial = (material: THREE.Material | THREE.Material[]): void => {
    if (Array.isArray(material)) {
        material.forEach((entry) => entry.dispose());
        return;
    }
    material.dispose();
};

const clearBeforeRender = (): void => {};

const attachOrbitGleam = (orbitLine: THREE.Line): void => {
    // Classic LineDashedMaterial has no dashOffset. NodeMaterial does, and WebGPURenderer
    // keeps that path on the WebGL2 fallback (GL linewidth is still ignored).
    orbitLine.computeLineDistances();
    const lineDistance = orbitLine.geometry.getAttribute('lineDistance');
    if (!lineDistance || lineDistance.count < MIN_ORBIT_LINE_POINTS) {
        return;
    }

    const orbitLength = lineDistance.getX(lineDistance.count - 1);
    if (!Number.isFinite(orbitLength) || orbitLength <= GLEAM_MIN_ORBIT_LENGTH) {
        return;
    }

    const dashSize = orbitLength * CONFIG.ORBIT.GLEAM_LENGTH_FRACTION;
    const gapSize = orbitLength - dashSize;
    if (dashSize <= 0 || gapSize <= 0) {
        return;
    }

    const gleamMaterial = new LineDashedNodeMaterial({
        color: CONFIG.ORBIT.GLEAM_COLOR,
        transparent: true,
        opacity: CONFIG.ORBIT.GLEAM_OPACITY,
        depthTest: true,
        depthWrite: false,
        toneMapped: CONFIG.ORBIT.TONE_MAPPED,
        blending: THREE.AdditiveBlending,
        dashSize,
        gapSize,
        dashOffset: 0,
    }) as OrbitGleamMaterial;

    const gleam = new THREE.Line(orbitLine.geometry, gleamMaterial);
    gleam.name = SELECTED_ORBIT_GLEAM_NAME;
    gleam.renderOrder = CONFIG.ORBIT.GLEAM_RENDER_ORDER;
    gleam.raycast = skipOrbitRaycast;
    gleam.userData[ORBIT_GLEAM_LENGTH_KEY] = orbitLength;
    gleam.userData[ORBIT_GLEAM_STARTED_MS_KEY] = performance.now();
    gleam.onBeforeRender = () => {
        const startedAtMs = gleam.userData[ORBIT_GLEAM_STARTED_MS_KEY] as number;
        const length = gleam.userData[ORBIT_GLEAM_LENGTH_KEY] as number;
        const elapsedSeconds = (performance.now() - startedAtMs) / MS_PER_SECOND;
        gleamMaterial.dashOffset = -(elapsedSeconds / CONFIG.ORBIT.GLEAM_LAP_SECONDS) * length;
    };
    orbitLine.add(gleam);
};

export const disposeSelectedOrbit = (
    _scene: THREE.Scene | null,
    orbitLine: THREE.Line | null,
): void => {
    if (!orbitLine) {
        return;
    }
    orbitLine.removeFromParent();

    const gleam = orbitLine.getObjectByName(SELECTED_ORBIT_GLEAM_NAME);
    if (gleam instanceof THREE.Line) {
        gleam.onBeforeRender = clearBeforeRender;
        orbitLine.remove(gleam);
        disposeLineMaterial(gleam.material);
    }

    orbitLine.geometry.dispose();
    disposeLineMaterial(orbitLine.material);
};

export interface SatelliteEntry {
    satId: string;
    noradId: number;
    name: string;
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
    const satelliteData = satellites.map(s => ({ satId: s.id, noradId: s.noradId, name: s.name.trim() }));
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
    dots.raycast = skipOrbitRaycast;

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

export const disposeSatellites = (_scene: THREE.Scene, satellites: SatellitePoints): void => {
    satellites.group.removeFromParent();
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

/** Satellite buffer is EarthPickGroup-local; camera / HUD overlays need world. */
export const readSatelliteWorldPosition = (
    scene: THREE.Scene,
    positions: Float32Array,
    index: number,
    target: THREE.Vector3,
): THREE.Vector3 => {
    readSatellitePosition(positions, index, target);
    earthPickGroupLocalToWorld(scene, target, target);
    return target;
};

export const createOrbit = (satelliteObj: Satellite): THREE.Line | null => {
    if (!satelliteObj) return null;

    const now = new Date();
    const segments = CONFIG.ORBIT.SEGMENTS;
    const positions = new Float32Array((segments + 1) * ORBIT_POSITION_COMPONENTS);
    const pointCount = sampleOrbitScenePoints(satelliteObj, now, segments, positions);
    if (pointCount < MIN_ORBIT_LINE_POINTS) {
        return null;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(
            positions.subarray(0, pointCount * ORBIT_POSITION_COMPONENTS),
            ORBIT_POSITION_COMPONENTS,
        ),
    );
    const material = new THREE.LineBasicMaterial({
        color: CONFIG.ORBIT.SELECTED_COLOR,
        transparent: true,
        opacity: CONFIG.ORBIT.OPACITY,
        depthTest: true,
        depthWrite: false,
        toneMapped: CONFIG.ORBIT.TONE_MAPPED,
    });

    const line = new THREE.Line(geometry, material);
    line.name = SELECTED_ORBIT_NAME;
    line.renderOrder = CONFIG.ORBIT.SELECTED_RENDER_ORDER;
    line.raycast = skipOrbitRaycast;
    attachOrbitGleam(line);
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
