import * as THREE from 'three';
import { CONFIG } from '../../../../config';

export interface WireframeEarth {
    mesh: THREE.LineSegments;
    setEnabled: (enabled: boolean) => void;
    updateRotation: (gmst: number) => void;
}

const MERIDIAN_SEGMENTS = 64;
const PARALLEL_SEGMENTS = 128;
const skipRaycast: THREE.LineSegments['raycast'] = () => {};

const geodeticToXYZ = (latDeg: number, lonDeg: number, radius: number): THREE.Vector3 => {
    const lat = THREE.MathUtils.degToRad(latDeg);
    const lon = THREE.MathUtils.degToRad(lonDeg);
    const horiz = radius * Math.cos(lat);
    // Match Three.js SphereGeometry equirectangular: +X = 0°, -Z = 90°E.
    return new THREE.Vector3(
        horiz * Math.cos(lon),
        radius * Math.sin(lat),
        -horiz * Math.sin(lon),
    );
};

const buildGraticuleGeometry = (): THREE.BufferGeometry => {
    const radius = CONFIG.EARTH.RADIUS * 1.001;
    const latStep = CONFIG.EARTH.GRID_LAT_STEP;
    const lonStep = CONFIG.EARTH.GRID_LON_STEP;
    const positions: number[] = [];

    for (let lon = 0; lon < 360; lon += lonStep) {
        for (let i = 0; i < MERIDIAN_SEGMENTS; i++) {
            const lat1 = -90 + (180 * i) / MERIDIAN_SEGMENTS;
            const lat2 = -90 + (180 * (i + 1)) / MERIDIAN_SEGMENTS;
            const p1 = geodeticToXYZ(lat1, lon, radius);
            const p2 = geodeticToXYZ(lat2, lon, radius);
            positions.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
        }
    }

    for (let lat = -90 + latStep; lat < 90; lat += latStep) {
        for (let i = 0; i < PARALLEL_SEGMENTS; i++) {
            const lon1 = (360 * i) / PARALLEL_SEGMENTS;
            const lon2 = (360 * (i + 1)) / PARALLEL_SEGMENTS;
            const p1 = geodeticToXYZ(lat, lon1, radius);
            const p2 = geodeticToXYZ(lat, lon2, radius);
            positions.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
        }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    return geometry;
};

export function createWireframeEarth(_sphereGeometry?: THREE.SphereGeometry): WireframeEarth {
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
    mesh.renderOrder = 3;
    mesh.raycast = skipRaycast;

    return {
        mesh,
        setEnabled: (enabled) => {
            mesh.visible = enabled;
        },
        updateRotation: (gmst) => {
            mesh.rotation.y = gmst - Math.PI;
        },
    };
}
