import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { CONFIG } from '../../../../config';
import type { Satellite } from '../../../../types/satellite';
import { attachToEarthPickGroup } from '../earth/createEarth';
import {
    createGroundTrackLine,
    disposeGroundTrackLine,
    writeGroundTrack,
} from '../selected/createGroundTrackLine';

/**
 * Ground track for the selected satellite. Sampled points are Earth-fixed
 * geography (per-sample GMST), so the line just rides EarthPickGroup's yaw:
 * no per-frame work, only creation plus the scene-time resample cadence.
 */
export const useGroundTrack = (
    sceneRef: React.MutableRefObject<THREE.Scene | null>,
    selectedSatellite: Satellite | null,
    sceneTimeMsRef: React.MutableRefObject<number>,
    clockEpoch: number,
    displayTime: Date,
    isSceneReady: boolean,
    isGroundTrackVisible: boolean,
): void => {
    const lineRef = useRef<THREE.LineSegments | null>(null);
    const lastSampleSceneMsRef = useRef(0);

    useEffect(() => {
        if (!isSceneReady || !sceneRef.current || !selectedSatellite || !isGroundTrackVisible) {
            return;
        }
        const scene = sceneRef.current;
        const line = createGroundTrackLine();
        writeGroundTrack(line, selectedSatellite, new Date(sceneTimeMsRef.current));
        attachToEarthPickGroup(line, scene, scene);
        lineRef.current = line;
        lastSampleSceneMsRef.current = sceneTimeMsRef.current;

        return () => {
            disposeGroundTrackLine(line);
            lineRef.current = null;
        };
    }, [isSceneReady, selectedSatellite, isGroundTrackVisible, sceneRef, sceneTimeMsRef, clockEpoch]);

    useEffect(() => {
        const line = lineRef.current;
        if (!line || !selectedSatellite) {
            return;
        }
        const sceneMs = displayTime.getTime();
        if (Math.abs(sceneMs - lastSampleSceneMsRef.current) < CONFIG.GROUND_TRACK.RESAMPLE_SCENE_MS) {
            return;
        }
        writeGroundTrack(line, selectedSatellite, displayTime);
        lastSampleSceneMsRef.current = sceneMs;
    }, [displayTime, selectedSatellite]);
};
