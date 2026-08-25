import React, { useCallback, useEffect, useState, useMemo, useRef } from 'react';
import type { Satellite, RawSatelliteData, SatelliteLiveTrack, SatelliteColorMode } from '../../../types/satellite';
import type { BorderMode, EarthLayerMode } from '../../../types/earth';
import { CELESTRAK_GROUP_ALL, DEFAULT_CELESTRAK_GROUP, mapUiGroupIdsToCelestrak } from '../../../types/earth';
import { getSatelliteGroups, getSatelliteList, type SatelliteGroupInfo } from '../../../services/api';
import { DEFAULT_SATELLITE_COLOR_MODE, mapSatelliteData } from '../../../types/satellite';

import { useThreeScene } from './hooks/useThreeScene';
import { useSatellites } from './hooks/useSatellites';
import { useInteraction } from './hooks/useInteraction';
import { useCameraAnimation } from './hooks/useCameraAnimation';
import { useFollowSatellite } from './hooks/useFollowSatellite';
import { useAllOrbits } from './hooks/useAllOrbits';
import { useRadar, type RadarAnchor } from './hooks/useRadar';
import MapToolbar from './ui/MapToolbar';
import RadarHud from './ui/RadarHud';
import SatelliteGroupSidebar, { type SatelliteListStatus } from './ui/SatelliteGroupSidebar';
import { CONFIG } from '../../../config';
import { propagateSelectedLiveTrack } from './Satellites';
import {
    RADIANS_TO_DEGREES,
    sceneCoordsToGeodetic,
    sceneUnitsToKm,
} from '../../../utils/orbit';

const HUD_WATERMARK_TOP_PX = 16;
const HUD_WATERMARK_LEFT_PX = 16;
const HUD_WATERMARK_Z_INDEX = 500;
const HUD_COORD_CHIP_BOTTOM_PX = 72;
const HUD_COORD_CHIP_RIGHT_PX = 20;
const HUD_COORD_DECIMALS = 4;
const DEFAULT_ACTIVE_GROUPS = [DEFAULT_CELESTRAK_GROUP];
const GROUP_ID_ALL = CELESTRAK_GROUP_ALL;
const LIVE_TRACK_INTERVAL_MS = 250;
const MIN_SPEED_SAMPLE_MS = 50;
const MAX_SPEED_SAMPLE_MS = CONFIG.SATELLITE.UPDATE_INTERVAL_MS * 3;
const MS_PER_SECOND = 1000;
const SCENE_SPEED_EPSILON = 1e-12;

interface ThreeSceneProps {
    selectedSatellite?: Satellite | null;
    onSatelliteClick?: (satellite: Satellite) => void;
    onSearchClick: () => void;
    isSearchOpen: boolean;
    onSelectedInVisibleSetChange?: (isInVisibleSet: boolean) => void;
    onEnableGroupReady?: (enableGroup: (groupId: string) => void) => void;
    onLiveTrackChange?: (track: SatelliteLiveTrack | null) => void;
    isFollowing: boolean;
    onFollowingChange: (following: boolean) => void;
    onMapReady?: () => void;
}

const ThreeScene: React.FC<ThreeSceneProps> = ({
    selectedSatellite,
    onSatelliteClick,
    onSearchClick,
    isSearchOpen,
    onSelectedInVisibleSetChange,
    onEnableGroupReady,
    onLiveTrackChange,
    isFollowing,
    onFollowingChange,
    onMapReady,
}) => {
    const [hoveredSat, setHoveredSat] = useState<Satellite | null>(null);
    const [tooltipPos, setTooltipPos] = useState<{ x: number, y: number } | null>(null);
    const [clickedCoords, setClickedCoords] = useState<{ lat: number, lng: number } | null>(null);
    const [earthLayer, setEarthLayer] = useState<EarthLayerMode>('black');
    const [borderMode, setBorderMode] = useState<BorderMode>('none');
    const [wireframeEnabled, setWireframeEnabled] = useState(false);
    const [activeGroups, setActiveGroups] = useState<string[]>(DEFAULT_ACTIVE_GROUPS);
    const [visibleSatellites, setVisibleSatellites] = useState<Satellite[]>([]);
    const [listStatus, setListStatus] = useState<SatelliteListStatus>('loading');
    const [listFetchNonce, setListFetchNonce] = useState(0);
    const [satelliteGroups, setSatelliteGroups] = useState<SatelliteGroupInfo[]>([]);
    const [groupsStatus, setGroupsStatus] = useState<SatelliteListStatus>('loading');
    const [groupsFetchNonce, setGroupsFetchNonce] = useState(0);
    const [focusRequestId, setFocusRequestId] = useState(0);
    const [allOrbitsEnabled, setAllOrbitsEnabled] = useState(false);
    const [isRadarEnabled, setIsRadarEnabled] = useState(false);
    const [radarAnchor, setRadarAnchor] = useState<RadarAnchor | null>(null);
    const [satelliteColorMode, setSatelliteColorMode] = useState<SatelliteColorMode>(DEFAULT_SATELLITE_COLOR_MODE);

    useEffect(() => {
        if (activeGroups.length === 0) {
            setVisibleSatellites([]);
            setListStatus('idle');
            return;
        }

        let cancelled = false;
        setListStatus('loading');

        const fetchVisibleSatellites = async () => {
            try {
                const celestrakGroups = mapUiGroupIdsToCelestrak(activeGroups);
                const response = await getSatelliteList(celestrakGroups);
                if (cancelled) {
                    return;
                }
                if (response.data && response.data.satellites) {
                    setVisibleSatellites(
                        response.data.satellites.map((raw: RawSatelliteData) => mapSatelliteData(raw))
                    );
                } else {
                    setVisibleSatellites([]);
                }
                setListStatus('idle');
            } catch (error) {
                console.error('Failed to fetch satellite group list', error);
                if (!cancelled) {
                    setListStatus('error');
                }
            }
        };

        fetchVisibleSatellites();
        return () => {
            cancelled = true;
        };
    }, [activeGroups, listFetchNonce]);

    useEffect(() => {
        let cancelled = false;
        setGroupsStatus('loading');

        const fetchSatelliteGroups = async () => {
            try {
                const response = await getSatelliteGroups();
                if (cancelled) {
                    return;
                }
                setSatelliteGroups(response.data?.groups ?? []);
                setGroupsStatus('idle');
            } catch (error) {
                console.error('Failed to fetch satellite groups', error);
                if (!cancelled) {
                    setGroupsStatus('error');
                }
            }
        };

        fetchSatelliteGroups();
        return () => {
            cancelled = true;
        };
    }, [groupsFetchNonce]);

    const filteredSatellites = useMemo(() => {
        if (activeGroups.length === 0) return [];
        return visibleSatellites.slice(0, CONFIG.SATELLITE.MAX_VISIBLE_SATELLITES);
    }, [visibleSatellites, activeGroups]);

    const isSelectedInVisibleSet = useMemo(() => {
        if (!selectedSatellite) return false;
        return filteredSatellites.some((sat) => sat.noradId === selectedSatellite.noradId);
    }, [selectedSatellite, filteredSatellites]);

    useEffect(() => {
        onSelectedInVisibleSetChange?.(isSelectedInVisibleSet);
    }, [isSelectedInVisibleSet, onSelectedInVisibleSetChange]);

    const sceneContext = useThreeScene();
    const { sceneRef, rendererRef, controlsRef, cameraRef, isSceneReady } = sceneContext;
    const didNotifyMapReady = useRef(false);

    const satelliteContext = useSatellites(sceneRef, filteredSatellites, satelliteColorMode);
    useAllOrbits(sceneRef, filteredSatellites, allOrbitsEnabled, isSceneReady);
    const { updateSatellites, getInterpolatedScenePositionRef } = satelliteContext;
    const focusFlightUntilMsRef = useRef(0);

    const { updateFollow, stopFollowImmediately } = useFollowSatellite(
        sceneContext,
        satelliteContext,
        selectedSatellite || null,
        isFollowing,
        focusRequestId,
        focusFlightUntilMsRef,
    );
    const updateFollowRef = useRef(updateFollow);
    updateFollowRef.current = updateFollow;

    const { nearby: radarNearby, originLabel: radarOriginLabel, updateRadar } = useRadar(
        sceneContext,
        satelliteContext,
        filteredSatellites,
        isRadarEnabled,
        radarAnchor,
    );
    const updateRadarRef = useRef(updateRadar);
    useEffect(() => {
        updateRadarRef.current = updateRadar;
    });

    useEffect(() => {
        if (!isFollowing || !selectedSatellite) {
            return;
        }
        setRadarAnchor({ kind: 'satellite', noradId: selectedSatellite.noradId });
    }, [isFollowing, selectedSatellite]);

    const handleResetCamera = useCallback(() => {
        stopFollowImmediately();
        onFollowingChange(false);
        if (controlsRef.current) {
            controlsRef.current.reset();
        }
    }, [stopFollowImmediately, onFollowingChange, controlsRef]);

    const handleSatelliteClick = useCallback((sat: Satellite) => {
        if (onSatelliteClick) onSatelliteClick(sat);
        setClickedCoords(null);
        setRadarAnchor({ kind: 'satellite', noradId: sat.noradId });
    }, [onSatelliteClick]);

    const handleDoubleClickSatellite = useCallback((sat: Satellite) => {
        handleSatelliteClick(sat);
        setFocusRequestId((id) => id + 1);
    }, [handleSatelliteClick]);

    const handleEarthClick = useCallback((coords: { lat: number; lng: number }) => {
        setClickedCoords(coords);
        if (!isFollowing) {
            setRadarAnchor({ kind: 'location', lat: coords.lat, lng: coords.lng });
        }
    }, [isFollowing]);

    useInteraction(
        sceneContext,
        satelliteContext,
        filteredSatellites,
        handleSatelliteClick,
        (satellite, screenPos) => {
            if (satellite && screenPos) {
                setHoveredSat(satellite);
                setTooltipPos(screenPos);
            } else {
                setHoveredSat(null);
                setTooltipPos(null);
            }
        },
        handleEarthClick,
        handleDoubleClickSatellite,
        handleResetCamera,
    );

    useCameraAnimation(
        sceneContext,
        satelliteContext,
        selectedSatellite || null,
        isSelectedInVisibleSet,
        focusRequestId,
        isFollowing,
        focusFlightUntilMsRef,
    );

    useEffect(() => {
        if (!selectedSatellite) {
            onLiveTrackChange?.(null);
            return;
        }

        const selected = selectedSatellite;
        let tleTrackNoradId: number | null = null;
        let prevScene: { x: number; y: number; z: number; timeMs: number } | null = null;
        let lastSpeedKmS: number | null = null;

        const sample = () => {
            const scenePos = getInterpolatedScenePositionRef.current(selected.noradId);
            if (scenePos) {
                const nowMs = performance.now();
                if (prevScene) {
                    const deltaMs = nowMs - prevScene.timeMs;
                    if (deltaMs >= MIN_SPEED_SAMPLE_MS && deltaMs <= MAX_SPEED_SAMPLE_MS) {
                        const dx = scenePos.x - prevScene.x;
                        const dy = scenePos.y - prevScene.y;
                        const dz = scenePos.z - prevScene.z;
                        const sceneDistance = Math.sqrt(dx * dx + dy * dy + dz * dz);
                        if (sceneDistance > SCENE_SPEED_EPSILON) {
                            lastSpeedKmS = sceneUnitsToKm(sceneDistance) / (deltaMs / MS_PER_SECOND);
                        }
                    }
                }
                prevScene = { x: scenePos.x, y: scenePos.y, z: scenePos.z, timeMs: nowMs };
                const geodetic = sceneCoordsToGeodetic(scenePos);
                onLiveTrackChange?.({
                    latitudeDeg: geodetic.latitude * RADIANS_TO_DEGREES,
                    longitudeDeg: geodetic.longitude * RADIANS_TO_DEGREES,
                    altitudeKm: geodetic.height,
                    speedKmS: lastSpeedKmS,
                });
                return;
            }

            if (tleTrackNoradId === selected.noradId) {
                return;
            }
            tleTrackNoradId = selected.noradId;
            onLiveTrackChange?.(propagateSelectedLiveTrack(selected));
        };

        sample();
        const intervalId = window.setInterval(sample, LIVE_TRACK_INTERVAL_MS);
        return () => {
            window.clearInterval(intervalId);
            onLiveTrackChange?.(null);
        };
    }, [selectedSatellite, getInterpolatedScenePositionRef, onLiveTrackChange]);

    const satelliteCountRef = useRef(filteredSatellites.length);
    satelliteCountRef.current = filteredSatellites.length;

    useEffect(() => {
        if (!rendererRef.current || !sceneRef.current || !cameraRef.current || !controlsRef.current) return;

        let frames = 0;
        let lastPerfLog = performance.now();

        const animate = () => {
            updateSatellites();
            updateFollowRef.current();

            if (sceneContext.earthUpdateRef?.current) {
                sceneContext.earthUpdateRef.current(new Date());
            }

            updateRadarRef.current();

            controlsRef.current.update();
            rendererRef.current.render(sceneRef.current, cameraRef.current);

            if (CONFIG.DEBUG.PERF_LOG) {
                frames += 1;
                const now = performance.now();
                if (now - lastPerfLog >= 1000) {
                    console.log('[perf] FPS:', frames, 'satellites:', satelliteCountRef.current);
                    frames = 0;
                    lastPerfLog = now;
                }
            }
        };

        rendererRef.current.setAnimationLoop(animate);
        return () => {
            // Strict Mode remounts this effect; without this, extra loops keep running.
            rendererRef.current?.setAnimationLoop(null);
        };
    }, [updateSatellites]);

    useEffect(() => {
        if (sceneContext.setEarthSettingsRef?.current) {
            sceneContext.setEarthSettingsRef.current({
                layer: earthLayer,
                border: borderMode,
                wireframe: wireframeEnabled,
            });
        }
    }, [earthLayer, borderMode, wireframeEnabled, sceneContext.setEarthSettingsRef]);

    const toggleGroup = (groupId: string) => {
        if (groupId === GROUP_ID_ALL) {
            setActiveGroups([GROUP_ID_ALL]);
        } else {
            let newGroups = activeGroups.filter(g => g !== GROUP_ID_ALL);
            if (newGroups.includes(groupId)) {
                newGroups = newGroups.filter(g => g !== groupId);
            } else {
                newGroups.push(groupId);
            }
            setActiveGroups(newGroups);
        }
    };

    const handleShowInGroup = useCallback((groupId: string) => {
        const resolvedGroupId = mapUiGroupIdsToCelestrak([groupId])[0];
        if (!resolvedGroupId || resolvedGroupId === GROUP_ID_ALL) {
            return;
        }
        setActiveGroups((prev) => {
            const withoutAll = prev.filter((id) => id !== GROUP_ID_ALL);
            if (withoutAll.includes(resolvedGroupId)) {
                return withoutAll;
            }
            return [...withoutAll, resolvedGroupId];
        });
    }, []);

    useEffect(() => {
        onEnableGroupReady?.(handleShowInGroup);
    }, [handleShowInGroup, onEnableGroupReady]);

    useEffect(() => {
        if (didNotifyMapReady.current) {
            return;
        }
        if (!isSceneReady || listStatus === 'loading') {
            return;
        }
        didNotifyMapReady.current = true;
        onMapReady?.();
    }, [isSceneReady, listStatus, onMapReady]);

    return (
        <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden', background: '#000' }}>
            <div ref={sceneContext.containerRef} style={{ width: '100%', height: '100%' }} />

            <div
                aria-hidden="true"
                style={{
                    position: 'absolute',
                    top: `${HUD_WATERMARK_TOP_PX}px`,
                    left: `${HUD_WATERMARK_LEFT_PX}px`,
                    zIndex: HUD_WATERMARK_Z_INDEX,
                    pointerEvents: 'none',
                    userSelect: 'none',
                    color: 'rgba(255, 255, 255, 0.45)',
                    fontFamily: 'Inter, system-ui, sans-serif',
                    fontWeight: 300,
                    letterSpacing: '2px',
                    fontSize: '0.9rem',
                    textTransform: 'uppercase',
                }}
            >
                ToolenMap
            </div>

            <MapToolbar
                earthLayer={earthLayer}
                borderMode={borderMode}
                wireframeEnabled={wireframeEnabled}
                onEarthLayerChange={setEarthLayer}
                onBorderModeChange={setBorderMode}
                onWireframeChange={setWireframeEnabled}
                onResetCamera={handleResetCamera}
                onSearchClick={onSearchClick}
                isSearchOpen={isSearchOpen}
                isFollowing={isFollowing}
                canFollow={Boolean(selectedSatellite && isSelectedInVisibleSet)}
                onFollowToggle={() => {
                    if (isFollowing) {
                        onFollowingChange(false);
                        return;
                    }
                    if (!selectedSatellite || !isSelectedInVisibleSet) {
                        return;
                    }
                    setRadarAnchor({ kind: 'satellite', noradId: selectedSatellite.noradId });
                    onFollowingChange(true);
                }}
                allOrbitsEnabled={allOrbitsEnabled}
                onAllOrbitsToggle={() => setAllOrbitsEnabled((enabled) => !enabled)}
                isRadarEnabled={isRadarEnabled}
                onRadarToggle={() => {
                    if (isRadarEnabled) {
                        setIsRadarEnabled(false);
                        return;
                    }
                    if (!radarAnchor) {
                        if (selectedSatellite && isSelectedInVisibleSet) {
                            setRadarAnchor({ kind: 'satellite', noradId: selectedSatellite.noradId });
                        } else if (clickedCoords) {
                            setRadarAnchor({
                                kind: 'location',
                                lat: clickedCoords.lat,
                                lng: clickedCoords.lng,
                            });
                        }
                    }
                    setIsRadarEnabled(true);
                }}
                colorMode={satelliteColorMode}
                onColorModeChange={setSatelliteColorMode}
            />

            {isRadarEnabled && (
                <RadarHud originLabel={radarOriginLabel} nearby={radarNearby} />
            )}

            <SatelliteGroupSidebar
                activeGroups={activeGroups}
                onToggleGroup={toggleGroup}
                listStatus={listStatus}
                satelliteCount={filteredSatellites.length}
                onRetryFetch={() => setListFetchNonce((nonce) => nonce + 1)}
                groups={satelliteGroups}
                groupsStatus={groupsStatus}
                onRetryGroups={() => setGroupsFetchNonce((nonce) => nonce + 1)}
            />

            {clickedCoords && (
                <div style={{
                    position: 'absolute',
                    bottom: `${HUD_COORD_CHIP_BOTTOM_PX}px`,
                    right: `${HUD_COORD_CHIP_RIGHT_PX}px`,
                    pointerEvents: 'none',
                    background: 'rgba(0, 0, 0, 0.8)',
                    backdropFilter: 'blur(8px)',
                    padding: '6px 12px',
                    borderRadius: '8px',
                    border: '1px solid rgba(255, 255, 255, 0.2)',
                    color: 'white',
                    fontFamily: 'monospace',
                    fontSize: '12px',
                    zIndex: 1000,
                    whiteSpace: 'nowrap',
                }}>
                    LAT: {clickedCoords.lat.toFixed(HUD_COORD_DECIMALS)}° | LNG: {clickedCoords.lng.toFixed(HUD_COORD_DECIMALS)}°
                </div>
            )}

            {hoveredSat && tooltipPos && (
                <div style={{
                    position: 'absolute', left: tooltipPos.x + 20, top: tooltipPos.y - 20,
                    pointerEvents: 'none', background: 'rgba(0, 0, 0, 0.75)', backdropFilter: 'blur(4px)',
                    padding: '8px 12px', borderRadius: '8px', border: '1px solid rgba(255, 255, 255, 0.2)',
                    color: 'white', fontFamily: 'system-ui, sans-serif', fontSize: '12px',
                    boxShadow: '0 4px 6px rgba(0,0,0,0.3)', transform: 'translate(0, -50%)',
                    whiteSpace: 'nowrap', zIndex: 1000
                }}>
                    <div style={{ fontWeight: 'bold', color: '#4db2ff' }}>{hoveredSat.name}</div>
                    <div style={{ fontSize: '10px', color: '#aaa' }}>NORAD: {hoveredSat.noradId}</div>
                    <div style={{ fontSize: '10px', color: '#aaa' }}>TYPE: {hoveredSat.classification || 'Unknown'}</div>
                </div>
            )}
        </div>
    );
};

export default ThreeScene;
