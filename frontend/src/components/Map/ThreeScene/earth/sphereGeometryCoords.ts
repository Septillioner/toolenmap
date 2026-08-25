import * as THREE from 'three';
import { sphereGeometryCartesianFromLatLngRad } from '../../../../utils/orbit';

export const SPHERE_UV_LATITUDE_RANGE_DEG = 180;
export const SPHERE_UV_LONGITUDE_RANGE_DEG = 360;
export const SPHERE_UV_LATITUDE_OFFSET_DEG = 90;
export const SPHERE_UV_LONGITUDE_OFFSET_DEG = 180;
const UNIT_SPHERE_CLAMP = 1;

/**
 * Three.js SphereGeometry / equirectangular UV frame: +X = 0°, -Z = 90°E.
 * EarthPickGroup-local. GMST yaw lives on the group, not in this mapping.
 */
export function sphereGeometryLatLngToLocal(
    latDeg: number,
    lonDeg: number,
    radius: number,
    target: THREE.Vector3,
): THREE.Vector3 {
    const point = sphereGeometryCartesianFromLatLngRad(
        THREE.MathUtils.degToRad(latDeg),
        THREE.MathUtils.degToRad(lonDeg),
        radius,
    );
    return target.set(point.x, point.y, point.z);
}

export function sphereGeometryUvToLatLng(u: number, v: number): { lat: number; lng: number } {
    return {
        lat: v * SPHERE_UV_LATITUDE_RANGE_DEG - SPHERE_UV_LATITUDE_OFFSET_DEG,
        lng: u * SPHERE_UV_LONGITUDE_RANGE_DEG - SPHERE_UV_LONGITUDE_OFFSET_DEG,
    };
}

export function sphereGeometryLocalToLatLng(local: THREE.Vector3): { lat: number; lng: number } {
    const radius = local.length();
    if (radius === 0) {
        return { lat: 0, lng: 0 };
    }

    const yNorm = THREE.MathUtils.clamp(local.y / radius, -UNIT_SPHERE_CLAMP, UNIT_SPHERE_CLAMP);
    const lat = THREE.MathUtils.radToDeg(Math.asin(yNorm));
    const lng = THREE.MathUtils.radToDeg(Math.atan2(-local.z, local.x));
    return { lat, lng };
}
