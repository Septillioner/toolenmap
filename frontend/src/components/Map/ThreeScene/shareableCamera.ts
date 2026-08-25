import * as THREE from 'three';
import { CONFIG } from '../../../config';
import { isEarthLookOrbitMode, type CameraOrbitMode as CameraOrbitModeId } from '../../../types/camera';
import type { ShareableCameraPose } from '../../../utils/viewUrl';
import {
    earthPickGroupLocalToWorld,
    earthPickGroupWorldToLocal,
} from './earth/createEarth';
import { sphereGeometryLatLngToLocal, sphereGeometryLocalToLatLng } from './earth/sphereGeometryCoords';

const VIEW_CAMERA_TARGET_ORIGIN_EPSILON = 0.05;
const VIEW_OPENING_POSE_EPSILON = 0.001;
const VIEW_WORLD_POSE_KEY_DECIMALS = 3;

const targetLocalScratch = new THREE.Vector3();
const cameraLocalScratch = new THREE.Vector3();
const offsetScratch = new THREE.Vector3();
const targetWorldScratch = new THREE.Vector3();
const cameraWorldScratch = new THREE.Vector3();
const sphericalScratch = new THREE.Spherical();

interface OrbitTargetControls {
    target: THREE.Vector3;
    update: () => void;
}

const isOriginPivot = (targetRadius: number | null | undefined): boolean =>
    targetRadius == null || targetRadius < VIEW_CAMERA_TARGET_ORIGIN_EPSILON;

const minZoomForMode = (orbitMode: CameraOrbitModeId): number => (
    isEarthLookOrbitMode(orbitMode)
        ? CONFIG.CONTROLS.MIN_DISTANCE
        : CONFIG.CONTROLS.TARGET_PIVOT_MIN_DISTANCE
);

const clampZoom = (zoom: number, orbitMode: CameraOrbitModeId): number =>
    THREE.MathUtils.clamp(zoom, minZoomForMode(orbitMode), CONFIG.CONTROLS.MAX_DISTANCE);

const hasSpherical = (pose: ShareableCameraPose): boolean =>
    pose.azimuth != null
    && pose.polar != null
    && Number.isFinite(pose.azimuth)
    && Number.isFinite(pose.polar);

export const captureWorldCameraKey = (
    camera: THREE.PerspectiveCamera,
    controls: OrbitTargetControls,
): string => {
    const decimals = VIEW_WORLD_POSE_KEY_DECIMALS;
    return [
        camera.position.x.toFixed(decimals),
        camera.position.y.toFixed(decimals),
        camera.position.z.toFixed(decimals),
        controls.target.x.toFixed(decimals),
        controls.target.y.toFixed(decimals),
        controls.target.z.toFixed(decimals),
    ].join(' ');
};

export const isOpeningCameraWorldPose = (
    camera: THREE.PerspectiveCamera,
    controls: OrbitTargetControls,
): boolean => {
    const { INITIAL_CAMERA_POSITION, INITIAL_CAMERA_TARGET } = CONFIG.SCENE;
    return Math.abs(camera.position.x - INITIAL_CAMERA_POSITION.x) <= VIEW_OPENING_POSE_EPSILON
        && Math.abs(camera.position.y - INITIAL_CAMERA_POSITION.y) <= VIEW_OPENING_POSE_EPSILON
        && Math.abs(camera.position.z - INITIAL_CAMERA_POSITION.z) <= VIEW_OPENING_POSE_EPSILON
        && Math.abs(controls.target.x - INITIAL_CAMERA_TARGET.x) <= VIEW_OPENING_POSE_EPSILON
        && Math.abs(controls.target.y - INITIAL_CAMERA_TARGET.y) <= VIEW_OPENING_POSE_EPSILON
        && Math.abs(controls.target.z - INITIAL_CAMERA_TARGET.z) <= VIEW_OPENING_POSE_EPSILON;
};

export const captureShareableCameraPose = (
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    controls: OrbitTargetControls,
    orbitMode: CameraOrbitModeId,
): ShareableCameraPose | null => {
    if (!earthPickGroupWorldToLocal(scene, controls.target, targetLocalScratch)) {
        return null;
    }
    if (!earthPickGroupWorldToLocal(scene, camera.position, cameraLocalScratch)) {
        return null;
    }

    const targetRadius = targetLocalScratch.length();
    const originPivot = isOriginPivot(targetRadius);
    offsetScratch.copy(cameraLocalScratch).sub(targetLocalScratch);
    sphericalScratch.setFromVector3(offsetScratch);
    sphericalScratch.makeSafe();

    const lookLocal = originPivot ? cameraLocalScratch : targetLocalScratch;
    const look = sphereGeometryLocalToLatLng(lookLocal);
    const zoom = isEarthLookOrbitMode(orbitMode) || originPivot
        ? cameraLocalScratch.length()
        : offsetScratch.length();

    if (!Number.isFinite(look.lat) || !Number.isFinite(look.lng) || !Number.isFinite(zoom) || zoom <= 0) {
        return null;
    }

    return {
        latitude: look.lat,
        longitude: look.lng,
        zoom,
        azimuth: sphericalScratch.theta,
        polar: sphericalScratch.phi,
        targetRadius: originPivot ? null : targetRadius,
    };
};

export const applyShareableCameraView = (
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    controls: OrbitTargetControls,
    pose: ShareableCameraPose,
    orbitMode: CameraOrbitModeId,
): boolean => {
    const zoom = clampZoom(pose.zoom, orbitMode);
    const restoreOriginPivot = isEarthLookOrbitMode(orbitMode) || isOriginPivot(pose.targetRadius);

    const azimuth = pose.azimuth;
    const polar = pose.polar;
    const restoreFromSpherical = hasSpherical(pose) && azimuth != null && polar != null;

    if (restoreOriginPivot) {
        targetLocalScratch.set(0, 0, 0);
        if (restoreFromSpherical) {
            sphericalScratch.set(zoom, polar, azimuth);
            sphericalScratch.makeSafe();
            offsetScratch.setFromSpherical(sphericalScratch);
            cameraLocalScratch.copy(offsetScratch);
        } else {
            sphereGeometryLatLngToLocal(pose.latitude, pose.longitude, zoom, cameraLocalScratch);
        }
    } else {
        const storedTargetRadius = pose.targetRadius ?? CONFIG.EARTH.RADIUS;
        sphereGeometryLatLngToLocal(
            pose.latitude,
            pose.longitude,
            storedTargetRadius,
            targetLocalScratch,
        );
        if (restoreFromSpherical) {
            sphericalScratch.set(zoom, polar, azimuth);
            sphericalScratch.makeSafe();
            offsetScratch.setFromSpherical(sphericalScratch);
            cameraLocalScratch.copy(targetLocalScratch).add(offsetScratch);
        } else {
            const cameraRadius = storedTargetRadius + zoom;
            cameraLocalScratch.copy(targetLocalScratch);
            if (cameraLocalScratch.lengthSq() === 0) {
                cameraLocalScratch.set(0, 0, cameraRadius);
            } else {
                cameraLocalScratch.setLength(cameraRadius);
            }
        }
    }

    if (!earthPickGroupLocalToWorld(scene, cameraLocalScratch, cameraWorldScratch)) {
        return false;
    }
    earthPickGroupLocalToWorld(scene, targetLocalScratch, targetWorldScratch);

    camera.position.copy(cameraWorldScratch);
    controls.target.copy(targetWorldScratch);
    camera.lookAt(targetWorldScratch);
    controls.update();
    return true;
};
