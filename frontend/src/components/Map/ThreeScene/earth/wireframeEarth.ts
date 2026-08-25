import * as THREE from 'three';
import { CONFIG } from '../../../../config';
import { sphereGeometryLatLngToLocal } from './sphereGeometryCoords';

export interface WireframeEarth {
    mesh: THREE.LineSegments;
    setEnabled: (enabled: boolean) => void;
    dispose: () => void;
}

const MERIDIAN_SEGMENTS = 64;
const PARALLEL_SEGMENTS = 128;
const skipRaycast: THREE.LineSegments['raycast'] = () => {};
const meridianStart = new THREE.Vector3();
const meridianEnd = new THREE.Vector3();
const parallelStart = new THREE.Vector3();
const parallelEnd = new THREE.Vector3();

const buildGraticuleGeometry = (): THREE.BufferGeometry => {
    const radius = CONFIG.EARTH.RADIUS * CONFIG.EARTH.GRID_RADIUS_SCALE;
    const latStep = CONFIG.EARTH.GRID_LAT_STEP;
    const lonStep = CONFIG.EARTH.GRID_LON_STEP;
    const positions: number[] = [];

    for (let lon = 0; lon < 360; lon += lonStep) {
        for (let i = 0; i < MERIDIAN_SEGMENTS; i++) {
            const lat1 = -90 + (180 * i) / MERIDIAN_SEGMENTS;
            const lat2 = -90 + (180 * (i + 1)) / MERIDIAN_SEGMENTS;
            sphereGeometryLatLngToLocal(lat1, lon, radius, meridianStart);
            sphereGeometryLatLngToLocal(lat2, lon, radius, meridianEnd);
            positions.push(
                meridianStart.x, meridianStart.y, meridianStart.z,
                meridianEnd.x, meridianEnd.y, meridianEnd.z,
            );
        }
    }

    for (let lat = -90 + latStep; lat < 90; lat += latStep) {
        for (let i = 0; i < PARALLEL_SEGMENTS; i++) {
            const lon1 = (360 * i) / PARALLEL_SEGMENTS;
            const lon2 = (360 * (i + 1)) / PARALLEL_SEGMENTS;
            sphereGeometryLatLngToLocal(lat, lon1, radius, parallelStart);
            sphereGeometryLatLngToLocal(lat, lon2, radius, parallelEnd);
            positions.push(
                parallelStart.x, parallelStart.y, parallelStart.z,
                parallelEnd.x, parallelEnd.y, parallelEnd.z,
            );
        }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    return geometry;
};

export function createWireframeEarth(): WireframeEarth {
    const geometry = buildGraticuleGeometry();
    const material = new THREE.LineBasicMaterial({
        color: CONFIG.EARTH.WIREFRAME_COLOR,
        transparent: true,
        opacity: CONFIG.EARTH.WIREFRAME_OPACITY,
        depthTest: true,
    });

    const mesh = new THREE.LineSegments(geometry, material);
    mesh.name = 'EarthLatLongGrid';
    mesh.visible = false;
    mesh.renderOrder = CONFIG.EARTH.GRID_RENDER_ORDER;
    mesh.raycast = skipRaycast;

    return {
        mesh,
        setEnabled: (enabled) => {
            mesh.visible = enabled;
        },
        dispose: () => {
            geometry.dispose();
            material.dispose();
        },
    };
}
