import * as THREE from 'three';
// @ts-ignore
import { gstime } from 'satellite.js';

import { CONFIG } from '../../../../config';
import type { EarthSettings } from '../../../../types/earth';
import { borderModeToUniform, getBorderStrength } from './borderOverlay';
import { createBlackAtmosphere, createBlackOceanShell } from './blackOceanShell';
import { createBorderShell } from './borderShell';
import { createCityLightsShell } from './cityLightsShell';
import { createCountryOutlines } from './countryOutlines';
import { earthGroupYawFromGmst } from './earthRotation';
import { createFlatMapShell } from './flatMapShell';
import { createNeonOutlines } from './neonOutlines';
import { createRealisticEarth } from './realisticEarth';
import { sphereGeometryLatLngToLocal } from './sphereGeometryCoords';
import { createWireframeEarth } from './wireframeEarth';

export const EARTH_PICK_GROUP_NAME = 'EarthPickGroup';
export const EARTH_GLOBE_MESH_NAME = 'Earth';
export const EARTH_FLAT_MAP_MESH_NAME = 'EarthFlatMap';
export const EARTH_BORDER_SHELL_MESH_NAME = 'EarthBorderShell';
export const EARTH_BLACK_OCEAN_MESH_NAME = 'EarthBlackOcean';

const EARTH_PICK_MESH_NAMES: ReadonlySet<string> = new Set([
    EARTH_GLOBE_MESH_NAME,
    EARTH_FLAT_MAP_MESH_NAME,
    EARTH_BORDER_SHELL_MESH_NAME,
    EARTH_BLACK_OCEAN_MESH_NAME,
]);

// Camera-facing / entering the globe: outward normal opposes the ray.
const FRONT_FACE_RAY_DOT_MAX = 0;

const earthPickMeshBuffer: THREE.Mesh[] = [];
const earthCenterWorld = new THREE.Vector3();
const sphereOutwardWorld = new THREE.Vector3();
const localPickRay = new THREE.Ray();
const inverseEarthPickMatrix = new THREE.Matrix4();
const localSphereHit = new THREE.Vector3();
const worldSphereHit = new THREE.Vector3();
const earthPickSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), CONFIG.EARTH.RADIUS);

let cachedEarthPickGroup: THREE.Object3D | null = null;

export const registerEarthPickGroup = (group: THREE.Object3D): void => {
    cachedEarthPickGroup = group;
};

export const unregisterEarthPickGroup = (group: THREE.Object3D): void => {
    if (cachedEarthPickGroup === group) {
        cachedEarthPickGroup = null;
    }
};

export const resolveEarthPickGroup = (scene: THREE.Scene): THREE.Object3D | null => {
    if (cachedEarthPickGroup) {
        return cachedEarthPickGroup;
    }
    const found = scene.getObjectByName(EARTH_PICK_GROUP_NAME) ?? null;
    if (found) {
        cachedEarthPickGroup = found;
    }
    return found;
};

export const attachToEarthPickGroup = (
    object: THREE.Object3D,
    scene: THREE.Scene,
    fallbackParent: THREE.Object3D,
): void => {
    const parent = resolveEarthPickGroup(scene) ?? fallbackParent;
    if (object.parent !== parent) {
        parent.add(object);
    }
};

/**
 * EarthPickGroup-local point → scene world (applies GMST yaw).
 * Satellite buffers, observer overlays, and click UV all use this local frame.
 * Does not rebuild matrixWorld — `updateEarth` already does that once per frame.
 */
export const earthPickGroupLocalToWorld = (
    scene: THREE.Scene,
    local: THREE.Vector3,
    target: THREE.Vector3,
): boolean => {
    target.copy(local);
    const earthGroup = resolveEarthPickGroup(scene);
    if (!earthGroup) {
        return false;
    }
    earthGroup.localToWorld(target);
    return true;
};

/**
 * Scene world → EarthPickGroup-local (undoes GMST yaw). Inverse of localToWorld.
 */
export const earthPickGroupWorldToLocal = (
    scene: THREE.Scene,
    world: THREE.Vector3,
    target: THREE.Vector3,
): boolean => {
    target.copy(world);
    const earthGroup = resolveEarthPickGroup(scene);
    if (!earthGroup) {
        return false;
    }
    earthGroup.worldToLocal(target);
    return true;
};

/**
 * Observer / Earth-click / Home focus: SphereGeometry lat/lng in EarthPickGroup,
 * then GMST yaw to world. Same path satellites take via `geodeticToEarthPickLocal`.
 */
export const earthPickGroupLatLngToWorld = (
    scene: THREE.Scene,
    latDeg: number,
    lngDeg: number,
    target: THREE.Vector3,
    radius: number = CONFIG.EARTH.RADIUS,
): boolean => {
    sphereGeometryLatLngToLocal(latDeg, lngDeg, radius, target);
    return earthPickGroupLocalToWorld(scene, target, target);
};

const collectEarthPickMeshes = (root: THREE.Object3D, into: THREE.Mesh[]): void => {
    into.length = 0;
    root.traverse((object) => {
        if (object instanceof THREE.Mesh && EARTH_PICK_MESH_NAMES.has(object.name)) {
            into.push(object);
        }
    });
};

/**
 * Camera-facing globe hit: geometric outward (center→point) opposes the ray.
 * Do not use `intersection.normal` — Three.js flips it toward the ray for both
 * DoubleSide faces, so the far side would still look front-facing.
 */
const isCameraFacingGlobeHit = (
    hit: THREE.Intersection,
    rayDirection: THREE.Vector3,
    centerWorld: THREE.Vector3,
): boolean => {
    sphereOutwardWorld.subVectors(hit.point, centerWorld);
    if (hit.face) {
        sphereOutwardWorld.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
        const faceFacesCamera = sphereOutwardWorld.dot(rayDirection) < FRONT_FACE_RAY_DOT_MAX;
        sphereOutwardWorld.subVectors(hit.point, centerWorld);
        const sphereFacesCamera = sphereOutwardWorld.dot(rayDirection) < FRONT_FACE_RAY_DOT_MAX;
        return faceFacesCamera && sphereFacesCamera;
    }
    return sphereOutwardWorld.dot(rayDirection) < FRONT_FACE_RAY_DOT_MAX;
};

const intersectEarthPickGroupFrontSphere = (
    earthPickGroup: THREE.Object3D,
    raycaster: THREE.Raycaster,
): THREE.Intersection | null => {
    inverseEarthPickMatrix.copy(earthPickGroup.matrixWorld).invert();
    localPickRay.copy(raycaster.ray).applyMatrix4(inverseEarthPickMatrix);
    earthPickSphere.radius = CONFIG.EARTH.RADIUS;
    earthPickSphere.center.set(0, 0, 0);
    const localPoint = localPickRay.intersectSphere(earthPickSphere, localSphereHit);
    if (!localPoint) {
        return null;
    }
    worldSphereHit.copy(localPoint).applyMatrix4(earthPickGroup.matrixWorld);
    return {
        distance: raycaster.ray.origin.distanceTo(worldSphereHit),
        point: worldSphereHit.clone(),
        object: earthPickGroup,
    };
};

/**
 * Nearest camera-facing Earth hit (front of the globe), never the far / back face.
 * Raycasts only globe meshes — not satellites parented to EarthPickGroup.
 */
export const pickEarthPickGroupFrontHit = (
    scene: THREE.Scene,
    raycaster: THREE.Raycaster,
): THREE.Intersection | null => {
    const earthPickGroup = resolveEarthPickGroup(scene);
    if (!earthPickGroup) {
        return null;
    }
    earthPickGroup.updateMatrixWorld();
    collectEarthPickMeshes(earthPickGroup, earthPickMeshBuffer);
    const hits = raycaster.intersectObjects(earthPickMeshBuffer, false);
    earthPickGroup.getWorldPosition(earthCenterWorld);

    let nearestFront: THREE.Intersection | null = null;
    for (const hit of hits) {
        if (!(hit.object instanceof THREE.Mesh)) {
            continue;
        }
        if (!isCameraFacingGlobeHit(hit, raycaster.ray.direction, earthCenterWorld)) {
            continue;
        }
        if (nearestFront === null || hit.distance < nearestFront.distance) {
            nearestFront = hit;
        }
    }
    if (nearestFront) {
        return nearestFront;
    }
    return intersectEarthPickGroupFrontSphere(earthPickGroup, raycaster);
};

export const createEarth = (scene: THREE.Scene) => {
    const earthGroup = new THREE.Group();
    earthGroup.name = EARTH_PICK_GROUP_NAME;
    scene.add(earthGroup);
    registerEarthPickGroup(earthGroup);

    const sphereGeometry = new THREE.SphereGeometry(CONFIG.EARTH.RADIUS, CONFIG.EARTH.SEGMENTS, CONFIG.EARTH.SEGMENTS);

    const realistic = createRealisticEarth(sphereGeometry);
    const oceanShell = createBlackOceanShell(sphereGeometry);
    const blackAtmosphere = createBlackAtmosphere(sphereGeometry);
    const flatMapShell = createFlatMapShell(sphereGeometry);
    const cityLightsShell = createCityLightsShell(sphereGeometry);
    const borderShell = createBorderShell(sphereGeometry);
    const countryOutlines = createCountryOutlines();
    const neonOutlines = createNeonOutlines(countryOutlines.mesh.geometry);
    const wireframe = createWireframeEarth();

    earthGroup.add(realistic.group);
    earthGroup.add(oceanShell.mesh);
    earthGroup.add(flatMapShell.mesh);
    earthGroup.add(cityLightsShell.mesh);
    earthGroup.add(borderShell.mesh);
    earthGroup.add(countryOutlines.mesh);
    earthGroup.add(neonOutlines.group);
    earthGroup.add(blackAtmosphere.mesh);
    earthGroup.add(wireframe.mesh);

    let skyInteriorView = false;
    let earthSettings: EarthSettings | null = null;

    const hideAllEarthParts = (): void => {
        realistic.setVisible(false);
        realistic.setAtmosphereVisible(false);
        oceanShell.setVisible(false);
        flatMapShell.setVisible(false);
        cityLightsShell.setVisible(false);
        blackAtmosphere.setVisible(false);
        borderShell.setVisible(false);
        countryOutlines.setVisible(false);
        neonOutlines.setVisible(false);
        wireframe.setEnabled(false);
    };

    /**
     * POV stands on the ground, so every lifted globe shell would be a wall in
     * front of the eye. The visible Earth is hidden there and only the sky
     * environment's depth occluder keeps below-horizon satellites out.
     */
    const applyEarthVisibility = (): void => {
        if (!earthSettings || skyInteriorView) {
            hideAllEarthParts();
            return;
        }
        const { layer, border, wireframe: wireframeOn } = earthSettings;
        const isBlack = layer === 'black';
        const isNeon = layer === 'neon';
        const isFlatShellLayer = isBlack || isNeon;
        const showCountryOutlines = border === 'countrylines';
        const showRasterOutline = border === 'outline';

        realistic.setVisible(!isFlatShellLayer);
        realistic.setAtmosphereVisible(true);
        oceanShell.setVisible(isFlatShellLayer);
        flatMapShell.setVisible(isFlatShellLayer);
        cityLightsShell.setVisible(isBlack);
        blackAtmosphere.setVisible(isFlatShellLayer);
        borderShell.setVisible(isFlatShellLayer && showRasterOutline);
        countryOutlines.setVisible(showCountryOutlines && !isNeon);
        neonOutlines.setVisible(isNeon && showCountryOutlines);
        wireframe.setEnabled(wireframeOn);
    };

    const applyEarthAppearance = ({ layer, border }: EarthSettings): void => {
        const isNeon = layer === 'neon';
        const isFlatShellLayer = layer === 'black' || isNeon;
        const showRasterOutline = border === 'outline';
        const rasterBorderMode = showRasterOutline ? 'outline' : 'none';

        oceanShell.setColor(isNeon ? CONFIG.EARTH.NEON_BASE_COLOR : CONFIG.EARTH.BLACK_OCEAN_COLOR);
        flatMapShell.setLandColor(isNeon ? CONFIG.EARTH.NEON_LAND_COLOR : CONFIG.EARTH.FLAT_LAND_COLOR);

        if (isFlatShellLayer) {
            if (showRasterOutline) {
                borderShell.setMode('outline');
            }
            realistic.setBorder(borderModeToUniform('none'), 0);
            return;
        }
        realistic.setTextureSet(layer);
        realistic.ensureLoaded();
        realistic.setBorder(
            borderModeToUniform(rasterBorderMode),
            getBorderStrength(rasterBorderMode),
        );
    };

    const updateEarth = (date: Date, sunDirection: THREE.Vector3) => {
        realistic.sunDirectionUniform.value.copy(sunDirection);
        blackAtmosphere.sunDirectionUniform.value.copy(sunDirection);
        cityLightsShell.sunDirectionUniform.value.copy(sunDirection);

        const gmst = gstime(date);
        earthGroup.rotation.y = earthGroupYawFromGmst(gmst);
        earthGroup.updateMatrixWorld();
    };

    // Appearance is kept up to date even while POV hides the globe, so leaving
    // POV restores the user's layer / border / wireframe choice without a reload.
    const setEarthSettings = (settings: EarthSettings) => {
        earthSettings = settings;
        applyEarthAppearance(settings);
        applyEarthVisibility();
    };

    const setSkyInteriorView = (enabled: boolean): void => {
        if (skyInteriorView === enabled) {
            return;
        }
        skyInteriorView = enabled;
        applyEarthVisibility();
    };

    let isDisposed = false;
    const dispose = () => {
        if (isDisposed) return;
        isDisposed = true;
        unregisterEarthPickGroup(earthGroup);
        scene.remove(earthGroup);
        realistic.dispose();
        oceanShell.dispose();
        blackAtmosphere.dispose();
        flatMapShell.dispose();
        cityLightsShell.dispose();
        borderShell.dispose();
        neonOutlines.dispose();
        countryOutlines.dispose();
        wireframe.dispose();
        sphereGeometry.dispose();
    };

    return {
        globe: realistic.globe,
        earthGroup,
        updateEarth,
        setEarthSettings,
        setSkyInteriorView,
        dispose,
    };
};
