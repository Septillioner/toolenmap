import * as THREE from 'three';
import { earthPickGroupWorldToLocal } from '../components/Map/ThreeScene/earth/createEarth';
import type { ObserverLocation } from '../components/Map/ThreeScene/tools/types';
import { lookAnglesFromEarthPickLocal, type TopocentricLook } from './lookAngles';
import type { SceneCoords } from './orbit';

const localScratch = new THREE.Vector3();
const worldScratch = new THREE.Vector3();

/**
 * Topocentric look angles for a celestial body, expressed through exactly the
 * same pipeline satellites use.
 *
 * Inputs are a scene-root unit direction plus the body's TRUE geocentric
 * distance, never its render position: the Sun is drawn on a compressed shell
 * and using that distance here would fabricate ~7 arcminutes of parallax. The
 * scene-root point is pushed back through `EarthPickGroup`'s GMST yaw so the
 * reported Az/Alt shares one frame and one convention with the satellite
 * readouts, the radar and the POV grid.
 */
export const celestialLookAngles = (
    scene: THREE.Scene,
    observer: ObserverLocation,
    direction: SceneCoords,
    distanceSceneUnits: number,
): TopocentricLook | null => {
    worldScratch.set(
        direction.x * distanceSceneUnits,
        direction.y * distanceSceneUnits,
        direction.z * distanceSceneUnits,
    );
    if (!earthPickGroupWorldToLocal(scene, worldScratch, localScratch)) {
        return null;
    }
    return lookAnglesFromEarthPickLocal(observer, localScratch);
};
