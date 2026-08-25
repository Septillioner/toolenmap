import * as THREE from 'three';
import { CONFIG } from '../../../../config';
import countryOutlineJson from '../../../../assets/countryOutlines.json?raw';

export interface CountryOutlines {
    mesh: THREE.LineSegments;
    setVisible: (visible: boolean) => void;
    updateRotation: (gmst: number) => void;
}

interface CountryOutlineAsset {
    rings: number[][];
}

const LON_LAT_STRIDE = 2;
const skipRaycast: THREE.LineSegments['raycast'] = () => {};

const geodeticToXYZ = (latDeg: number, lonDeg: number, radius: number, target: THREE.Vector3): THREE.Vector3 => {
    const lat = THREE.MathUtils.degToRad(latDeg);
    const lon = THREE.MathUtils.degToRad(lonDeg);
    const horiz = radius * Math.cos(lat);
    // Match Three.js SphereGeometry equirectangular: +X = 0°, -Z = 90°E.
    return target.set(
        horiz * Math.cos(lon),
        radius * Math.sin(lat),
        -horiz * Math.sin(lon),
    );
};

const parseOutlineRings = (): number[][] => {
    const parsed = JSON.parse(countryOutlineJson) as CountryOutlineAsset;
    return parsed.rings;
};

const buildCountryOutlineGeometry = (): THREE.BufferGeometry => {
    const radius = CONFIG.EARTH.RADIUS * CONFIG.EARTH.COUNTRY_OUTLINE_RADIUS_SCALE;
    const positions: number[] = [];
    const start = new THREE.Vector3();
    const end = new THREE.Vector3();

    for (const ring of parseOutlineRings()) {
        const lastIndex = ring.length - LON_LAT_STRIDE * 2;
        for (let i = 0; i <= lastIndex; i += LON_LAT_STRIDE) {
            const lon1 = ring[i];
            const lat1 = ring[i + 1];
            const lon2 = ring[i + 2];
            const lat2 = ring[i + 3];
            geodeticToXYZ(lat1, lon1, radius, start);
            geodeticToXYZ(lat2, lon2, radius, end);
            positions.push(start.x, start.y, start.z, end.x, end.y, end.z);
        }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    return geometry;
};

export function createCountryOutlines(): CountryOutlines {
    const geometry = buildCountryOutlineGeometry();
    const material = new THREE.LineBasicMaterial({
        color: CONFIG.EARTH.BORDER_LINE_COLOR,
        transparent: true,
        opacity: CONFIG.EARTH.COUNTRY_OUTLINE_OPACITY,
        depthTest: true,
    });

    const mesh = new THREE.LineSegments(geometry, material);
    mesh.name = 'EarthCountryOutlines';
    mesh.visible = false;
    mesh.renderOrder = CONFIG.EARTH.COUNTRY_OUTLINE_RENDER_ORDER;
    mesh.raycast = skipRaycast;

    return {
        mesh,
        setVisible: (visible) => {
            mesh.visible = visible;
        },
        updateRotation: (gmst) => {
            mesh.rotation.y = gmst - Math.PI;
        },
    };
}
