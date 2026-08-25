import * as THREE from 'three';
import { CONFIG } from '../../../../config';
import { WGS84_EARTH_RADIUS_KM } from '../../../../utils/orbit';

export const RADAR_GROUP_NAME = 'RadarRange';

const skipRaycast: THREE.Mesh['raycast'] = () => {};

export function kmToSceneUnits(distanceKm: number): number {
    return distanceKm * (CONFIG.EARTH.RADIUS / WGS84_EARTH_RADIUS_KM);
}

const RANGE_SCENE = kmToSceneUnits(CONFIG.RADAR.RANGE_KM);
const RING_INNER_SCENE = RANGE_SCENE * CONFIG.RADAR.RING_INNER_RATIO;
const CENTER_RADIUS_SCENE = RANGE_SCENE * CONFIG.RADAR.CENTER_RADIUS_RATIO;

const disposeMesh = (mesh: THREE.Mesh): void => {
    mesh.geometry.dispose();
    const material = mesh.material;
    if (Array.isArray(material)) {
        material.forEach((entry) => entry.dispose());
        return;
    }
    material.dispose();
};

const createOverlayMesh = (
    geometry: THREE.BufferGeometry,
    opacity: number,
): THREE.Mesh => {
    const material = new THREE.MeshBasicMaterial({
        color: CONFIG.RADAR.COLOR,
        transparent: true,
        opacity,
        side: THREE.DoubleSide,
        depthTest: true,
        depthWrite: false,
        toneMapped: false,
        blending: THREE.NormalBlending,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.raycast = skipRaycast;
    mesh.renderOrder = CONFIG.RADAR.RENDER_ORDER;
    mesh.frustumCulled = false;
    return mesh;
};

export const createRadarMesh = (): THREE.Group => {
    const group = new THREE.Group();
    group.name = RADAR_GROUP_NAME;
    group.visible = false;
    group.renderOrder = CONFIG.RADAR.RENDER_ORDER;
    group.frustumCulled = false;

    const disc = createOverlayMesh(
        new THREE.CircleGeometry(RANGE_SCENE, CONFIG.RADAR.RING_SEGMENTS),
        CONFIG.RADAR.DISC_OPACITY,
    );
    const ring = createOverlayMesh(
        new THREE.RingGeometry(
            RING_INNER_SCENE,
            RANGE_SCENE,
            CONFIG.RADAR.RING_SEGMENTS,
        ),
        CONFIG.RADAR.RING_OPACITY,
    );
    const center = createOverlayMesh(
        new THREE.CircleGeometry(CENTER_RADIUS_SCENE, CONFIG.RADAR.RING_SEGMENTS),
        CONFIG.RADAR.RING_OPACITY,
    );

    group.add(disc);
    group.add(ring);
    group.add(center);
    return group;
};

export const disposeRadarMesh = (group: THREE.Group): void => {
    group.removeFromParent();
    const children = [...group.children];
    for (const child of children) {
        group.remove(child);
        if (child instanceof THREE.Mesh) {
            disposeMesh(child);
        }
    }
};

export const radarRangeSceneUnits = RANGE_SCENE;
