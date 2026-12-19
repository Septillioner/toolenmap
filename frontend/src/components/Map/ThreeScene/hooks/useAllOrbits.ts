import { useEffect } from 'react';
import type { MutableRefObject } from 'react';
import * as THREE from 'three';
import type { Satellite } from '../../../../types/satellite';
import { createAllOrbits, disposeAllOrbits } from '../AllOrbits';
import { attachToEarthPickGroup } from '../earth/createEarth';

export const useAllOrbits = (
    sceneRef: MutableRefObject<THREE.Scene | null>,
    satellites: Satellite[],
    enabled: boolean,
    isSceneReady: boolean,
    sceneTimeMsRef: MutableRefObject<number>,
    clockEpoch: number,
): void => {
    useEffect(() => {
        const scene = sceneRef.current;
        if (!enabled || !isSceneReady || !scene) {
            return;
        }

        const object = createAllOrbits(satellites, new Date(sceneTimeMsRef.current));
        if (object) {
            attachToEarthPickGroup(object, scene, scene);
        }

        return () => {
            disposeAllOrbits(scene, object);
        };
    }, [sceneRef, satellites, enabled, isSceneReady, sceneTimeMsRef, clockEpoch]);
};
