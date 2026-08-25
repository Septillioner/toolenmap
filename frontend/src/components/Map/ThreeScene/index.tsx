import React, { useCallback, useEffect, useState, useMemo, useRef } from 'react';
import type { Satellite, RawSatelliteData, SatelliteLiveTrack, SatelliteColorMode } from '../../../types/satellite';
import {
    CELESTRAK_GROUP_ALL,
    DEFAULT_BORDER_MODE,
    DEFAULT_EARTH_LAYER,
    mapUiGroupIdsToCelestrak,
    type BorderMode,
    type EarthLayerMode,
    type GroupRecipe,
} from '../../../types/earth';
import { getSatelliteGroups, getSatelliteList, type SatelliteGroupInfo } from '../../../services/api';
import { DEFAULT_SATELLITE_COLOR_MODE, mapSatelliteData } from '../../../types/satellite';

import { useThreeScene } from './hooks/useThreeScene';
import { useSatellites } from './hooks/useSatellites';
import { useInteraction } from './hooks/useInteraction';
import { useCameraAnimation, type HomeFocusRequest } from './hooks/useCameraAnimation';
import { useFollowSatellite } from './hooks/useFollowSatellite';
import { useAllOrbits } from './hooks/useAllOrbits';
import { useRadar } from './hooks/useRadar';
import { useSelectionRing } from './hooks/useSelectionRing';
import { useHoverNameLabel } from './hooks/useHoverNameLabel';
import { useTools } from './tools/useTools';
import type { ToolId } from './tools/types';
import MapToolbar from './ui/MapToolbar';
import RadarHud from './ui/RadarHud';
import type { LocationStatus } from './ui/RadarHud';
import SatelliteGroupSidebar, { type SatelliteListStatus } from './ui/SatelliteGroupSidebar';
import Clock from '../../UI/Clock';
import { CONFIG } from '../../../config';
import { requestObserverCoordinates, type ObserverCoordinates } from '../../../utils/observerLocation';
import { useStationsPassHint } from '../../../hooks/useStationsPassHint';
import { propagateSelectedLiveTrack } from './Satellites';
import {
    RADIANS_TO_DEGREES,
    sceneCoordsToGeodetic,
    sceneUnitsToKm,
} from '../../../utils/orbit';
import {
    HUD_CHIP,
    HUD_COLORS,
    HUD_FONT,
    HUD_STACK,
    TOOLBAR,
    hudCoordChipBottomPx,
    hudStripStyle,
} from './ui/toolbarStyles';
import type { LoadingPhase } from '../../UI/LoadingScreen';

const HUD_WATERMARK_TOP_PX = 16;
const HUD_WATERMARK_LEFT_PX = TOOLBAR.LEFT_OFFSET;
const HUD_COORD_DECIMALS = 4;
const WATERMARK_LETTER_SPACING_PX = 2;
const WATERMARK_SIZE_REM = 0.9;
const WATERMARK_COLOR = 'rgba(255, 255, 255, 0.45)';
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
    onLoadingPhaseChange?: (phase: LoadingPhase) => void;
    activeGroups: string[];
    onActiveGroupsChange: React.Dispatch<React.SetStateAction<string[]>>;
    activeToolId: ToolId;
    onActiveToolIdChange: (toolId: ToolId) => void;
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
    onLoadingPhaseChange,
    activeGroups,
    onActiveGroupsChange,
    activeToolId,
    onActiveToolIdChange,
}) => {
    const [earthLayer, setEarthLayer] = useState<EarthLayerMode>(DEFAULT_EARTH_LAYER);
    const [borderMode, setBorderMode] = useState<BorderMode>(DEFAULT_BORDER_MODE);
    const [wireframeEnabled, setWireframeEnabled] = useState(false);
    const [visibleSatellites, setVisibleSatellites] = useState<Satellite[]>([]);
    const [listStatus, setListStatus] = useState<SatelliteListStatus>('loading');
    const [listFetchNonce, setListFetchNonce] = useState(0);
    const [satelliteGroups, setSatelliteGroups] = useState<SatelliteGroupInfo[]>([]);
    const [groupsStatus, setGroupsStatus] = useState<SatelliteListStatus>('loading');
    const [groupsFetchNonce, setGroupsFetchNonce] = useState(0);
    const [focusRequestId, setFocusRequestId] = useState(0);
    const [homeFocusRequest, setHomeFocusRequest] = useState<HomeFocusRequest | null>(null);
    const [allOrbitsEnabled, setAllOrbitsEnabled] = useState(false);
    const [satelliteColorMode, setSatelliteColorMode] = useState<SatelliteColorMode>(DEFAULT_SATELLITE_COLOR_MODE);
    const [locationStatus, setLocationStatus] = useState<LocationStatus>('idle');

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
    const {
        origin: toolOrigin,
        observer,
        sceneTime,
        overlayHostRef,
        isToolHudOpen,
        activateTool,
        bindSatelliteOrigin,
        bindObserverOrigin,
        setObserverFromClick,
        setObserverLocation,
        syncSceneTime,
    } = useTools(sceneContext, isSceneReady, activeToolId, onActiveToolIdChange);

    const satelliteContext = useSatellites(sceneRef, filteredSatellites, satelliteColorMode, isSceneReady);
    useAllOrbits(sceneRef, filteredSatellites, allOrbitsEnabled, isSceneReady);
    const { updateSatellites, getInterpolatedScenePositionRef } = satelliteContext;
    const updateSatellitesRef = useRef(updateSatellites);
    useEffect(() => {
        updateSatellitesRef.current = updateSatellites;
    });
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
        activeToolId === 'radar',
        toolOrigin,
        observer,
        overlayHostRef,
        isSceneReady,
    );
    const updateRadarRef = useRef(updateRadar);
    useEffect(() => {
        updateRadarRef.current = updateRadar;
    });

    const { updateSelectionRing } = useSelectionRing(
        sceneContext,
        satelliteContext,
        selectedSatellite || null,
    );
    const updateSelectionRingRef = useRef(updateSelectionRing);
    useEffect(() => {
        updateSelectionRingRef.current = updateSelectionRing;
    });

    const { setHoveredSatellite, updateHoverNameLabel } = useHoverNameLabel(
        sceneContext,
        satelliteContext,
    );
    const updateHoverNameLabelRef = useRef(updateHoverNameLabel);
    useEffect(() => {
        updateHoverNameLabelRef.current = updateHoverNameLabel;
    });

    useEffect(() => {
        if (!isFollowing || !selectedSatellite) {
            return;
        }
        bindSatelliteOrigin(selectedSatellite.noradId);
    }, [isFollowing, selectedSatellite, bindSatelliteOrigin]);

    useEffect(() => {
        if (activeToolId === 'none' || toolOrigin || !selectedSatellite) {
            return;
        }
        bindSatelliteOrigin(selectedSatellite.noradId);
    }, [activeToolId, toolOrigin, selectedSatellite, bindSatelliteOrigin]);

    const handleResetCamera = useCallback(() => {
        stopFollowImmediately();
        onFollowingChange(false);
        if (controlsRef.current) {
            controlsRef.current.reset();
        }
    }, [stopFollowImmediately, onFollowingChange, controlsRef]);

    const handleSatelliteClick = useCallback((sat: Satellite) => {
        if (onSatelliteClick) onSatelliteClick(sat);
        bindSatelliteOrigin(sat.noradId);
    }, [onSatelliteClick, bindSatelliteOrigin]);

    const handleDoubleClickSatellite = useCallback((sat: Satellite) => {
        handleSatelliteClick(sat);
        setFocusRequestId((id) => id + 1);
    }, [handleSatelliteClick]);

    const handleEarthClick = useCallback((coords: { lat: number; lng: number }) => {
        setObserverFromClick(coords.lat, coords.lng);
        if (!isFollowing) {
            bindObserverOrigin();
        }
    }, [isFollowing, setObserverFromClick, bindObserverOrigin]);

    const handleRadarNearbyClick = useCallback((noradId: number) => {
        const satelliteMatch = filteredSatellites.find((entry) => entry.noradId === noradId);
        if (!satelliteMatch) {
            return;
        }
        handleSatelliteClick(satelliteMatch);
    }, [filteredSatellites, handleSatelliteClick]);

    const handleUseMyLocation = useCallback(async (): Promise<ObserverCoordinates | null> => {
        setLocationStatus('pending');
        const coordinates = await requestObserverCoordinates();
        if (!coordinates) {
            setLocationStatus('unavailable');
            return null;
        }
        setObserverLocation(coordinates.lat, coordinates.lng, coordinates.source, coordinates.altM);
        if (!isFollowing) {
            bindObserverOrigin();
        }
        setLocationStatus('idle');
        return coordinates;
    }, [bindObserverOrigin, isFollowing, setObserverLocation]);

    const flyCameraToObserver = useCallback((lat: number, lng: number) => {
        stopFollowImmediately();
        onFollowingChange(false);
        setHomeFocusRequest((previous) => ({
            id: (previous?.id ?? 0) + 1,
            lat,
            lng,
        }));
    }, [stopFollowImmediately, onFollowingChange]);

    const handleFocusHome = useCallback(async () => {
        if (observer) {
            flyCameraToObserver(observer.lat, observer.lng);
            return;
        }
        if (locationStatus === 'pending') {
            return;
        }
        const coordinates = await handleUseMyLocation();
        if (!coordinates) {
            return;
        }
        flyCameraToObserver(coordinates.lat, coordinates.lng);
    }, [observer, locationStatus, handleUseMyLocation, flyCameraToObserver]);

    const stationsPassHint = useStationsPassHint(
        filteredSatellites,
        activeGroups,
        observer,
        activeToolId === 'radar',
    );

    useInteraction(
        sceneContext,
        satelliteContext,
        filteredSatellites,
        handleSatelliteClick,
        setHoveredSatellite,
        handleEarthClick,
        handleDoubleClickSatellite,
        handleResetCamera,
        selectedSatellite?.noradId ?? null,
    );

    useCameraAnimation(
        sceneContext,
        satelliteContext,
        selectedSatellite || null,
        isSelectedInVisibleSet,
        focusRequestId,
        isFollowing,
        focusFlightUntilMsRef,
        homeFocusRequest,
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
        const renderer = rendererRef.current;
        const scene = sceneRef.current;
        const camera = cameraRef.current;
        const controls = controlsRef.current;
        if (!isSceneReady || !renderer || !scene || !camera || !controls) return;

        let frames = 0;
        let lastPerfLog = performance.now();

        const animate = () => {
            updateSatellitesRef.current();

            const now = new Date();
            syncSceneTime(now);
            if (sceneContext.earthUpdateRef?.current) {
                sceneContext.earthUpdateRef.current(now);
            }

            updateFollowRef.current();
            updateRadarRef.current();
            updateSelectionRingRef.current(renderer.domElement.clientHeight);

            controls.update();
            updateHoverNameLabelRef.current(renderer.domElement.clientHeight);
            renderer.render(scene, camera);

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

        renderer.setAnimationLoop(animate);
        return () => {
            renderer.setAnimationLoop(null);
        };
    }, [isSceneReady, cameraRef, controlsRef, rendererRef, sceneRef, sceneContext.earthUpdateRef, syncSceneTime]);

    useEffect(() => {
        if (!isSceneReady || !sceneContext.setEarthSettingsRef?.current) {
            return;
        }
        sceneContext.setEarthSettingsRef.current({
            layer: earthLayer,
            border: borderMode,
            wireframe: wireframeEnabled,
        });
    }, [isSceneReady, earthLayer, borderMode, wireframeEnabled, sceneContext.setEarthSettingsRef]);

    const toggleGroup = (groupId: string) => {
        if (groupId === GROUP_ID_ALL) {
            onActiveGroupsChange([GROUP_ID_ALL]);
        } else {
            onActiveGroupsChange((prev) => {
                let newGroups = prev.filter(g => g !== GROUP_ID_ALL);
                if (newGroups.includes(groupId)) {
                    newGroups = newGroups.filter(g => g !== groupId);
                } else {
                    newGroups.push(groupId);
                }
                return newGroups;
            });
        }
    };

    const handleShowInGroup = useCallback((groupId: string) => {
        const resolvedGroupId = mapUiGroupIdsToCelestrak([groupId])[0];
        if (!resolvedGroupId || resolvedGroupId === GROUP_ID_ALL) {
            return;
        }
        onActiveGroupsChange((prev) => {
            const withoutAll = prev.filter((id) => id !== GROUP_ID_ALL);
            if (withoutAll.includes(resolvedGroupId)) {
                return withoutAll;
            }
            return [...withoutAll, resolvedGroupId];
        });
    }, [onActiveGroupsChange]);

    const handleApplyRecipe = useCallback((recipe: GroupRecipe) => {
        onActiveGroupsChange([...recipe.groups]);
        setSatelliteColorMode(recipe.colorMode);
        setAllOrbitsEnabled(false);
    }, [onActiveGroupsChange]);

    useEffect(() => {
        onEnableGroupReady?.(handleShowInGroup);
    }, [handleShowInGroup, onEnableGroupReady]);

    useEffect(() => {
        if (didNotifyMapReady.current) {
            return;
        }
        if (!isSceneReady) {
            onLoadingPhaseChange?.('scene');
            return;
        }
        if (listStatus === 'loading') {
            onLoadingPhaseChange?.('catalog');
        }
    }, [isSceneReady, listStatus, onLoadingPhaseChange]);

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

    const showCoordChip = Boolean(
        observer
        && !isToolHudOpen
        && !selectedSatellite,
    );

    return (
        <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden', background: '#000' }}>
            <div ref={sceneContext.containerRef} style={{ width: '100%', height: '100%' }} />

            {!selectedSatellite && (
                <div
                    aria-hidden="true"
                    style={{
                        position: 'absolute',
                        top: `${HUD_WATERMARK_TOP_PX}px`,
                        left: `${HUD_WATERMARK_LEFT_PX}px`,
                        zIndex: HUD_STACK.WATERMARK_Z_INDEX,
                        pointerEvents: 'none',
                        userSelect: 'none',
                        color: WATERMARK_COLOR,
                        fontFamily: HUD_FONT.FAMILY,
                        fontWeight: 300,
                        letterSpacing: `${WATERMARK_LETTER_SPACING_PX}px`,
                        fontSize: `${WATERMARK_SIZE_REM}rem`,
                        textTransform: 'uppercase',
                    }}
                >
                    ToolenMap
                </div>
            )}

            <MapToolbar
                earthLayer={earthLayer}
                borderMode={borderMode}
                wireframeEnabled={wireframeEnabled}
                onEarthLayerChange={setEarthLayer}
                onBorderModeChange={setBorderMode}
                onWireframeChange={setWireframeEnabled}
                onResetCamera={handleResetCamera}
                onFocusHome={handleFocusHome}
                isHomePending={locationStatus === 'pending' && !observer}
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
                    bindSatelliteOrigin(selectedSatellite.noradId);
                    onFollowingChange(true);
                }}
                allOrbitsEnabled={allOrbitsEnabled}
                onAllOrbitsToggle={() => setAllOrbitsEnabled((enabled) => !enabled)}
                activeToolId={activeToolId}
                isToolHudOpen={isToolHudOpen}
                onToolSelect={(toolId) => {
                    activateTool(toolId, {
                        selectedNoradId: selectedSatellite?.noradId ?? null,
                        isSelectedVisible: isSelectedInVisibleSet,
                    });
                }}
                colorMode={satelliteColorMode}
                onColorModeChange={setSatelliteColorMode}
            />

            {activeToolId === 'radar' && (
                <RadarHud
                    originLabel={radarOriginLabel}
                    nearby={radarNearby}
                    selectedNoradId={selectedSatellite?.noradId ?? null}
                    onNearbyClick={handleRadarNearbyClick}
                    onUseMyLocation={() => {
                        void handleUseMyLocation();
                    }}
                    locationStatus={locationStatus}
                    passHint={stationsPassHint}
                    onPassHintClick={handleRadarNearbyClick}
                />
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
                onApplyRecipe={handleApplyRecipe}
            />

            {showCoordChip && observer && (
                <div style={{
                    ...hudStripStyle(true),
                    position: 'absolute',
                    bottom: `${hudCoordChipBottomPx()}px`,
                    right: `${TOOLBAR.LEFT_OFFSET}px`,
                    pointerEvents: 'none',
                    padding: `${HUD_CHIP.PADDING_Y_PX}px ${HUD_CHIP.PADDING_X_PX}px`,
                    color: HUD_COLORS.TEXT,
                    fontFamily: HUD_FONT.NUMERIC,
                    fontSize: `${HUD_CHIP.FONT_SIZE_PX}px`,
                    fontVariantNumeric: 'tabular-nums',
                    zIndex: HUD_STACK.CLOCK_Z_INDEX,
                    whiteSpace: 'nowrap',
                }}>
                    LAT: {observer.lat.toFixed(HUD_COORD_DECIMALS)}° | LNG: {observer.lng.toFixed(HUD_COORD_DECIMALS)}°
                </div>
            )}
            <Clock time={sceneTime} />
        </div>
    );
};

export default ThreeScene;
