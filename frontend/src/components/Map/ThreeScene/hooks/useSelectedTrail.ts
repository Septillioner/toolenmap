import { useCallback, useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { Satellite } from '../../../../types/satellite';
import { attachToEarthPickGroup } from '../earth/createEarth';
import { readSatellitePosition, type SatelliteEntry } from '../Satellites';
import {
    createTrailLine,
    disposeTrailLine,
    resetTrail,
    updateTrailHead,
    type TrailLine,
} from '../selected/createTrailLine';

interface SceneContext {
    sceneRef: React.MutableRefObject<THREE.Scene | null>;
}

interface SatelliteContext {
    satellitePositionsRef: React.MutableRefObject<Float32Array | null>;
    satelliteDataRef: React.MutableRefObject<SatelliteEntry[]>;
}

/**
 * Fading trail behind the selected satellite. Recreated (buffer cleared) on
 * selection change and on every clockEpoch bump — a Live snap or speed change
 * jumps scene time and would smear the trail otherwise.
 */
export const useSelectedTrail = (
    { sceneRef }: SceneContext,
    { satellitePositionsRef, satelliteDataRef }: SatelliteContext,
    selectedSatellite: Satellite | null,
    clockEpoch: number,
    overlayHostRef: React.MutableRefObject<THREE.Group | null>,
    isSceneReady: boolean,
    isTrailVisible: boolean,
) => {
    const trailRef = useRef<TrailLine | null>(null);
    const satLocalScratch = useRef(new THREE.Vector3());
    const selectedNoradRef = useRef<number | null>(null);
    selectedNoradRef.current = selectedSatellite?.noradId ?? null;
    const selectedNoradId = selectedSatellite?.noradId ?? null;
    const shouldShowTrail = selectedNoradId != null && isTrailVisible;

    useEffect(() => {
        if (!isSceneReady || !shouldShowTrail || !sceneRef.current) {
            return;
        }
        const scene = sceneRef.current;
        const trail = createTrailLine();
        attachToEarthPickGroup(trail.line, scene, overlayHostRef.current ?? scene);
        trailRef.current = trail;

        return () => {
            disposeTrailLine(trail);
            trailRef.current = null;
        };
    }, [isSceneReady, shouldShowTrail, clockEpoch, sceneRef, overlayHostRef]);

    const updateSelectedTrail = useCallback(() => {
        const trail = trailRef.current;
        if (!trail) {
            return;
        }
        const noradId = selectedNoradRef.current;
        const positions = satellitePositionsRef.current;
        const data = satelliteDataRef.current;
        if (noradId == null || !positions || data.length === 0) {
            resetTrail(trail);
            return;
        }
        const index = data.findIndex((entry) => entry.noradId === noradId);
        if (index < 0) {
            resetTrail(trail);
            return;
        }
        const satLocal = readSatellitePosition(positions, index, satLocalScratch.current);
        if (
            !Number.isFinite(satLocal.x)
            || !Number.isFinite(satLocal.y)
            || !Number.isFinite(satLocal.z)
        ) {
            resetTrail(trail);
            return;
        }
        updateTrailHead(trail, satLocal.x, satLocal.y, satLocal.z, performance.now());
    }, [satelliteDataRef, satellitePositionsRef]);

    return { updateSelectedTrail };
};
