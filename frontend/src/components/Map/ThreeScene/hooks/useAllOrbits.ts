import { useEffect } from 'react';
import type { MutableRefObject } from 'react';
import * as THREE from 'three';
import type { Satellite } from '../../../../types/satellite';
import { createAllOrbits, disposeAllOrbits } from '../AllOrbits';

export const useAllOrbits = (
    sceneRef: MutableRefObject<THREE.Scene | null>,
    satellites: Satellite[],
    enabled: boolean,
    isSceneReady: boolean,
): void => {
    useEffect(() => {
        const scene = sceneRef.current;
        if (!enabled || !isSceneReady || !scene) {
            return;
        }

        const object = createAllOrbits(satellites);
        if (object) {
            scene.add(object);
        }

        return () => {
            disposeAllOrbits(scene, object);
        };
    }, [sceneRef, satellites, enabled, isSceneReady]);
};
