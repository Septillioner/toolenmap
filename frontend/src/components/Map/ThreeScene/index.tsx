import React, { useCallback, useEffect, useState, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { Satellite, RawSatelliteData, SatelliteLiveTrack, SatelliteColorMode } from '../../../types/satellite';
import {
    CELESTRAK_GROUP_ALL,
    DEFAULT_BORDER_MODE,
    DEFAULT_EARTH_LAYER,
    mapUiGroupIdsToCelestrak,
    type BorderMode,
    type EarthLayerMode,
} from '../../../types/earth';
import { getSatelliteGroups, getSatelliteList, type SatelliteGroupInfo } from '../../../services/api';
import { DEFAULT_SATELLITE_COLOR_MODE, mapSatelliteData } from '../../../types/satellite';
import {
    CameraOrbitMode,
    DEFAULT_HOME_CAMERA_ORBIT_MODE,
    type CameraOrbitMode as CameraOrbitModeId,
} from '../../../types/camera';
import type { CelestialTarget } from '../../../types/celestial';
import type { ShareableCameraPose } from '../../../utils/viewUrl';
import { useShareableCameraView } from '../../../hooks/useShareableCameraView';

import { useThreeScene } from './hooks/useThreeScene';
import { resetToOpeningCameraFraming } from './Controls';
import { useSatellites, type SatelliteLodDrive } from './hooks/useSatellites';
import {
    SelectedSatelliteOnlyFilterContext,
    type SelectedSatelliteOnlyFilter,
} from './hooks/useSelectedSatelliteOnlyFilter';
import { isSceneClockLive, useSceneClock } from './hooks/useSceneClock';
import { useInteraction } from './hooks/useInteraction';
import { useCameraAnimation, type HomeFocusRequest } from './hooks/useCameraAnimation';
import { useFollowSatellite } from './hooks/useFollowSatellite';
import { useCameraOrbitMode } from './hooks/useCameraOrbitMode';
import { usePovCameraFeed } from './hooks/usePovCameraFeed';
import { useAllOrbits } from './hooks/useAllOrbits';
import { useRadar } from './hooks/useRadar';
import { useHomeMarker } from './hooks/useHomeMarker';
import { usePasses } from './hooks/usePasses';
import { usePovEnvironment } from './hooks/usePovEnvironment';
import { useCelestialSky } from './hooks/useCelestialSky';
import { usePovHud } from './hooks/usePovHud';
import { usePovPasses } from './hooks/usePovPasses';
import { useSelectionRing } from './hooks/useSelectionRing';
import { useSelectedFootprint } from './hooks/useSelectedFootprint';
import { useSelectedNadir } from './hooks/useSelectedNadir';
import { useSelectedTrail } from './hooks/useSelectedTrail';
import { useGroundTrack } from './hooks/useGroundTrack';
import { useHoverNameLabel } from './hooks/useHoverNameLabel';
import type {
    SelectedOverlayVisibility,
} from './hooks/useSelectedOverlayVisibility';
import { useTools } from './tools/useTools';
import type { ObserverLocation, ToolId } from './tools/types';
import AttributionStrip from './ui/AttributionStrip';
import PovCrosshair from './ui/PovCrosshair';
import ObserverPovHud from './ui/pov/ObserverPovHud';
import OffscreenTargetIndicator from './ui/pov/OffscreenTargetIndicator';
import MapToolbar from './ui/MapToolbar';
import RadarHud from './ui/RadarHud';
import PassesPanel from './ui/PassesPanel';
import type { LocationStatus } from './ui/RadarHud';
import LayersDock from './ui/layers/LayersDock';
import type { SatelliteListStatus } from './ui/layers/SatelliteGroupPicker';
import Clock from '../../UI/Clock';
import { CONFIG } from '../../../config';
import { readDebugColorMode, readDebugEarthLayer, readDebugObserver } from '../../../debugQuery';
import {
    beginTimedFrame,
    finishTimedFrame,
    FrameStage,
    markFrameStage,
    PERF_SNAPSHOT_INTERVAL_MS,
    recordRendererStats,
} from './perfSnapshot';
import { requestGpuTimestampSample } from './gpuTimestamp';
import { requestObserverCoordinates, type ObserverCoordinates, formatObserverCoordinates } from '../../../utils/observerLocation';
import { useStationsPassHint } from '../../../hooks/useStationsPassHint';
import { propagateSelectedLiveTrack } from './Satellites';
import { getGroupColorLegendRows } from './satellitePointColor';
import {
    RADIANS_TO_DEGREES,
    sceneCoordsToGeodetic,
    sceneUnitsToKm,
} from '../../../utils/orbit';
import {
    HUD_FONT,
    HUD_STACK,
    TOOLBAR,
    hudOffsetLeftCss,
    hudOffsetTopCss,
} from './ui/toolbarStyles';
import { useHudLayout } from './hooks/useHudLayout';
import type { LoadingPhase } from '../../UI/LoadingScreen';

const HUD_WATERMARK_TOP_PX = 16;
const HUD_WATERMARK_LEFT_PX = TOOLBAR.LEFT_OFFSET;
const WATERMARK_LETTER_SPACING_PX = 2;
const WATERMARK_SIZE_REM = 0.9;
const WATERMARK_COLOR = 'rgba(255, 255, 255, 0.45)';
const GROUP_ID_ALL = CELESTRAK_GROUP_ALL;
const LIVE_TRACK_INTERVAL_MS = 250;
const MIN_SPEED_SAMPLE_MS = 50;
const MAX_SPEED_SAMPLE_MS = CONFIG.SATELLITE.UPDATE_INTERVAL_MS * 3;
const MS_PER_SECOND = 1000;
const SCENE_SPEED_EPSILON = 1e-12;
const TIME_ANIMATION_STAGES = CONFIG.DEBUG.DEVELOPER_TOOLS;
const OPAQUE_SCENE_BACKGROUND = new THREE.Color(CONFIG.SCENE.BACKGROUND_COLOR);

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
    cameraOrbitMode: CameraOrbitModeId;
    onCameraOrbitModeChange: (mode: CameraOrbitModeId) => void;
    bootCameraPose: ShareableCameraPose | null;
    bootCameraOrbitMode: CameraOrbitModeId;
    inboundCameraPose: ShareableCameraPose | null;
    inboundCameraOrbitMode: CameraOrbitModeId;
    inboundGeneration: number;
    onSatelliteFocusReady?: (focusSatellite: () => void) => void;
    onSetRadarTargetReady?: (setRadarTarget: (noradId: number) => void) => void;
    onFindPassesReady?: (findPasses: (satellite: Satellite) => void) => void;
    /** Lets the unified search offer a Home fix without owning the geolocation flow. */
    onRequestHomeLocationReady?: (requestHomeLocation: () => void) => void;
    onHomePositionChange?: (homePosition: ObserverLocation | null) => void;
    /** Sun, Moon or star target, arbitrated against the satellite selection in App. */
    celestialTarget: CelestialTarget | null;
    onCelestialTargetChange: (target: CelestialTarget | null) => void;
    onSceneTimeRefReady?: (sceneTimeMsRef: React.MutableRefObject<number>) => void;
    onSceneDisplayTimeChange?: (displayTimeMs: number) => void;
    /** Lets the satellite card yield the compact sheet slot to Display / groups. */
    onCompactSheetOpenChange?: (isOpen: boolean) => void;
    overlayVisibility: SelectedOverlayVisibility;
}

/** Only one bottom sheet may be visible at a time in the compact HUD. */
type CompactSheetId = 'none' | 'layers';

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
    cameraOrbitMode,
    onCameraOrbitModeChange,
    bootCameraPose,
    bootCameraOrbitMode,
    inboundCameraPose,
    inboundCameraOrbitMode,
    inboundGeneration,
    onSatelliteFocusReady,
    onSetRadarTargetReady,
    onFindPassesReady,
    onRequestHomeLocationReady,
    onHomePositionChange,
    celestialTarget,
    onCelestialTargetChange,
    onSceneTimeRefReady,
    onSceneDisplayTimeChange,
    onCompactSheetOpenChange,
    overlayVisibility,
}) => {
    const [earthLayer, setEarthLayer] = useState<EarthLayerMode>(
        () => readDebugEarthLayer() ?? DEFAULT_EARTH_LAYER,
    );
    const [borderMode, setBorderMode] = useState<BorderMode>(DEFAULT_BORDER_MODE);
    const [wireframeEnabled, setWireframeEnabled] = useState(false);
    const [visibleSatellites, setVisibleSatellites] = useState<Satellite[]>([]);
    const [listStatus, setListStatus] = useState<SatelliteListStatus>('loading');
    const [listFetchNonce, setListFetchNonce] = useState(0);
    const [satelliteGroups, setSatelliteGroups] = useState<SatelliteGroupInfo[]>([]);
    const [groupsStatus, setGroupsStatus] = useState<SatelliteListStatus>('loading');
    const [groupsFetchNonce, setGroupsFetchNonce] = useState(0);
    const [passesMinElevationDeg, setPassesMinElevationDeg] = useState<number>(
        CONFIG.PASSES.DEFAULT_MIN_ELEVATION_DEG,
    );
    const [passesSpanMs, setPassesSpanMs] = useState<number>(CONFIG.PASSES.DEFAULT_SPAN_MS);
    const [focusRequestId, setFocusRequestId] = useState(0);
    const [homeFocusRequest, setHomeFocusRequest] = useState<HomeFocusRequest | null>(null);
    const [globeEnterRequestId, setGlobeEnterRequestId] = useState(0);
    const [targetEnterRequestId, setTargetEnterRequestId] = useState(0);
    const [isEarthFocusActive, setIsEarthFocusActive] = useState(() => bootCameraPose == null);
    const [allOrbitsEnabled, setAllOrbitsEnabled] = useState(false);
    const [isSelectedSatelliteOnly, setIsSelectedSatelliteOnly] = useState(false);
    const [satelliteColorMode, setSatelliteColorMode] = useState<SatelliteColorMode>(
        () => readDebugColorMode() ?? DEFAULT_SATELLITE_COLOR_MODE,
    );
    const [locationStatus, setLocationStatus] = useState<LocationStatus>('idle');
    const [compactSheet, setCompactSheet] = useState<CompactSheetId>('none');
    const [starsEnabled, setStarsEnabled] = useState(true);
    const [starLimitingMagnitude, setStarLimitingMagnitude] = useState(
        CONFIG.STARS.DEFAULT_LIMITING_MAGNITUDE,
    );
    // Layer master switches. They gate rendering only: selection, active
    // groups, search results and every child setting survive a hide/show.
    const [satelliteLayerVisible, setSatelliteLayerVisible] = useState(true);
    const [skyLayerVisible, setSkyLayerVisible] = useState(true);
    const [povGridVisible, setPovGridVisible] = useState(true);

    const areStarsVisible = skyLayerVisible && starsEnabled;
    const isPovGridVisible = skyLayerVisible && povGridVisible;

    useEffect(() => {
        if (inboundGeneration === 0) {
            return;
        }
        setIsEarthFocusActive(inboundCameraPose == null);
    }, [inboundGeneration, inboundCameraPose]);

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
        return visibleSatellites;
    }, [visibleSatellites, activeGroups]);

    const isSelectedInVisibleSet = useMemo(() => {
        if (!selectedSatellite) return false;
        return filteredSatellites.some((sat) => sat.noradId === selectedSatellite.noradId);
    }, [selectedSatellite, filteredSatellites]);

    const groupLegendRows = useMemo(
        () => getGroupColorLegendRows(filteredSatellites),
        [filteredSatellites],
    );

    useEffect(() => {
        onSelectedInVisibleSetChange?.(isSelectedInVisibleSet);
    }, [isSelectedInVisibleSet, onSelectedInVisibleSetChange]);

    const sceneContext = useThreeScene(bootCameraPose, bootCameraOrbitMode);
    const { sceneRef, rendererRef, controlsRef, cameraRef, isSceneReady } = sceneContext;
    const hudRootRef = useRef<HTMLDivElement>(null);
    const { isCompact, buttonSizePx } = useHudLayout();
    const didNotifyMapReady = useRef(false);
    const {
        radarTarget,
        homePosition,
        passesTarget,
        observer,
        overlayHostRef,
        isToolHudOpen,
        activateTool,
        setRadarTargetToSatellite,
        setHomePosition,
        setHomePositionIfUnset,
        setPassesTarget,
        clearPassesTarget,
        openPassesForSatellite,
        setObserverFromClick,
        setObserverLocation,
    } = useTools(sceneContext, isSceneReady, activeToolId, onActiveToolIdChange);

    const cameraOrbitModeRef = useRef(cameraOrbitMode);
    cameraOrbitModeRef.current = cameraOrbitMode;
    const activeToolIdRef = useRef(activeToolId);
    activeToolIdRef.current = activeToolId;
    const observerRef = useRef(observer);
    observerRef.current = observer;
    const homePositionRef = useRef(homePosition);
    homePositionRef.current = homePosition;
    const radarTargetRef = useRef(radarTarget);
    radarTargetRef.current = radarTarget;
    const selectedNoradIdRef = useRef<number | null>(selectedSatellite?.noradId ?? null);
    selectedNoradIdRef.current = selectedSatellite?.noradId ?? null;
    // Nothing selected (or a selection outside the active groups) leaves the
    // filter without a target: the LOD then keeps its normal set instead of
    // emptying the sky, and the control reads disabled.
    const selectedOnlyNoradId = isSelectedSatelliteOnly && isSelectedInVisibleSet
        ? selectedSatellite?.noradId ?? null
        : null;
    const selectedOnlyNoradIdRef = useRef<number | null>(selectedOnlyNoradId);
    selectedOnlyNoradIdRef.current = selectedOnlyNoradId;
    const satelliteLodDrive = useMemo<SatelliteLodDrive>(() => ({
        sceneRef,
        cameraRef,
        cameraOrbitModeRef,
        activeToolIdRef,
        observerRef,
        homePositionRef,
        radarTargetRef,
        selectedNoradIdRef,
        selectedOnlyNoradIdRef,
    }), [sceneRef, cameraRef]);

    const sceneClock = useSceneClock();
    const {
        displayTime,
        rate: sceneRate,
        paused: scenePaused,
        liveTracking,
        clockEpoch,
        timeMsRef: sceneTimeMsRef,
        tick: tickSceneClock,
        applyPreset: applyScenePreset,
        goLive: goSceneLive,
    } = sceneClock;
    const tickSceneClockRef = useRef(tickSceneClock);
    tickSceneClockRef.current = tickSceneClock;

    const sceneClockDrive = useMemo(() => ({
        timeMsRef: sceneClock.timeMsRef,
        rateRef: sceneClock.rateRef,
        pausedRef: sceneClock.pausedRef,
        generationRef: sceneClock.generationRef,
    }), [
        sceneClock.timeMsRef,
        sceneClock.rateRef,
        sceneClock.pausedRef,
        sceneClock.generationRef,
    ]);

    useEffect(() => {
        const debugObserver = readDebugObserver();
        if (!debugObserver) {
            return;
        }
        setObserverLocation(debugObserver.lat, debugObserver.lng, 'manual');
        setHomePosition({
            lat: debugObserver.lat,
            lng: debugObserver.lng,
            altM: CONFIG.TOOLS.DEFAULT_OBSERVER_ALT_M,
        });
    }, [setObserverLocation, setHomePosition]);

    const satelliteContext = useSatellites(
        sceneRef,
        filteredSatellites,
        satelliteColorMode,
        isSceneReady,
        sceneClockDrive,
        satelliteLodDrive,
        satelliteLayerVisible,
    );
    // The all-visible-orbits batch has nothing left to draw once a single
    // satellite is displayed, so the filter suppresses it without discarding
    // the user's toggle.
    useAllOrbits(
        sceneRef,
        filteredSatellites,
        allOrbitsEnabled && !isSelectedSatelliteOnly && satelliteLayerVisible,
        isSceneReady,
        sceneTimeMsRef,
        clockEpoch,
    );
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
        cameraOrbitMode,
    );
    const updateFollowRef = useRef(updateFollow);
    updateFollowRef.current = updateFollow;

    const {
        applyOrbitPivot,
        applyOrbitLook,
        copyOrbitAimWorld,
        markHomeAsOrbitTarget,
        markEarthAsOrbitTarget,
        markSatelliteAsOrbitTarget,
        skyInteriorViewRef,
        povLookRef,
        isSkyInteriorView,
        isPovLookLocked,
        setPovLookLocked,
        isGyroEnabled,
        canEnableGyro,
        gyroButtonTitle,
        toggleGyro,
    } = useCameraOrbitMode(
        sceneContext,
        satelliteContext,
        observer,
        cameraOrbitMode,
        isFollowing,
        focusFlightUntilMsRef,
        selectedSatellite?.noradId ?? null,
    );
    const {
        videoRef,
        isCameraEnabled,
        isCameraFeedActive,
        canEnableCamera,
        cameraButtonTitle,
        toggleCamera,
    } = usePovCameraFeed(isSkyInteriorView);
    const applyOrbitPivotRef = useRef(applyOrbitPivot);
    applyOrbitPivotRef.current = applyOrbitPivot;
    const applyOrbitLookRef = useRef(applyOrbitLook);
    applyOrbitLookRef.current = applyOrbitLook;

    const prevOrbitModeRef = useRef(cameraOrbitMode);
    const inboundGenForOrbitRef = useRef(inboundGeneration);
    useEffect(() => {
        const inboundChanged = inboundGenForOrbitRef.current !== inboundGeneration;
        inboundGenForOrbitRef.current = inboundGeneration;
        const previousMode = prevOrbitModeRef.current;
        prevOrbitModeRef.current = cameraOrbitMode;
        if (previousMode === cameraOrbitMode) {
            return;
        }
        if (inboundChanged && inboundGeneration > 0) {
            return;
        }
        if (isFollowing) {
            return;
        }
        if (cameraOrbitMode === CameraOrbitMode.Globe) {
            setGlobeEnterRequestId((id) => id + 1);
            return;
        }
        if (
            cameraOrbitMode === CameraOrbitMode.Target
            && previousMode === CameraOrbitMode.Pov
        ) {
            setTargetEnterRequestId((id) => id + 1);
        }
    }, [cameraOrbitMode, isFollowing, inboundGeneration]);

    useShareableCameraView(
        sceneContext,
        isSceneReady,
        cameraOrbitMode,
        inboundCameraPose,
        inboundCameraOrbitMode,
        inboundGeneration,
    );

    const {
        nearby: radarNearby,
        satLocation: radarSatLocation,
        updateRadar,
        labelSourceRef: radarLabelSourceRef,
    } = useRadar(
        sceneContext,
        satelliteContext,
        filteredSatellites,
        activeToolId === 'radar',
        radarTarget,
        homePosition,
        overlayHostRef,
        isSceneReady,
        skyInteriorViewRef,
        satelliteLayerVisible,
    );
    const updateRadarRef = useRef(updateRadar);
    useEffect(() => {
        updateRadarRef.current = updateRadar;
    });

    const { updateHomeMarkerFrame } = useHomeMarker(
        sceneContext,
        homePosition,
        overlayHostRef,
        isSceneReady,
        skyInteriorViewRef,
    );
    const updateHomeMarkerRef = useRef(updateHomeMarkerFrame);
    updateHomeMarkerRef.current = updateHomeMarkerFrame;

    const { updatePovEnvironment } = usePovEnvironment(
        sceneContext,
        observer,
        skyInteriorViewRef,
        isCameraFeedActive,
        overlayHostRef,
        isSceneReady,
        isPovGridVisible,
    );
    const updatePovEnvironmentRef = useRef(updatePovEnvironment);
    updatePovEnvironmentRef.current = updatePovEnvironment;

    const {
        selectCelestialTarget,
        pickCelestialTarget,
        readCelestialFixRef,
        updateCelestialSky,
    } = useCelestialSky(
        sceneContext,
        isSceneReady,
        isSkyInteriorView,
        skyInteriorViewRef,
        observer,
        areStarsVisible,
        starLimitingMagnitude,
        celestialTarget,
        onCelestialTargetChange,
    );
    const updateCelestialSkyRef = useRef(updateCelestialSky);
    updateCelestialSkyRef.current = updateCelestialSky;

    // Selecting a sky object and selecting a satellite are the same act of
    // choosing "the target": a celestial target takes over the POV target HUD,
    // and picking a satellite drops it again.
    const handleCelestialClick = useCallback((ndcX: number, ndcY: number): boolean => {
        const picked = pickCelestialTarget(ndcX, ndcY);
        if (!picked) {
            return false;
        }
        selectCelestialTarget(picked);
        return true;
    }, [pickCelestialTarget, selectCelestialTarget]);

    // A sky target is only meaningful from under the sky, so leaving POV drops it.
    useEffect(() => {
        if (!isSkyInteriorView && celestialTarget) {
            onCelestialTargetChange(null);
        }
    }, [isSkyInteriorView, celestialTarget, onCelestialTargetChange]);

    const povTargetSatellite = isSelectedInVisibleSet ? (selectedSatellite ?? null) : null;
    const povPassesRef = usePovPasses(
        povTargetSatellite,
        homePosition ?? observer,
        isSkyInteriorView,
        sceneTimeMsRef,
    );
    const {
        updatePovHud,
        observerSnapshot: povObserverSnapshot,
        indicatorLabel: povIndicatorLabel,
        indicatorWriterRef: povIndicatorWriterRef,
    } = usePovHud(sceneContext, satelliteContext, {
        cameraOrbitMode,
        skyInteriorViewRef,
        povLookRef,
        observer,
        selectedSatellite: selectedSatellite ?? null,
        isSelectedInVisibleSet,
        passesRef: povPassesRef,
        sceneTimeMsRef,
        readCelestialFixRef,
        hasCelestialTarget: celestialTarget !== null,
    });
    const updatePovHudRef = useRef(updatePovHud);
    updatePovHudRef.current = updatePovHud;
    const isSceneClockLiveNow = isSceneClockLive(sceneRate, scenePaused, liveTracking);

    const overlayVisibilityRef = useRef(overlayVisibility);
    overlayVisibilityRef.current = overlayVisibility;

    // Hiding the layer must not clear the selection, so the overlays take the
    // satellite as null while the card, passes and radar rows keep it.
    const overlaySatellite = satelliteLayerVisible ? (selectedSatellite ?? null) : null;

    const { updateSelectionRing } = useSelectionRing(
        sceneContext,
        satelliteContext,
        overlaySatellite,
    );
    const updateSelectionRingRef = useRef(updateSelectionRing);
    useEffect(() => {
        updateSelectionRingRef.current = updateSelectionRing;
    });

    const { updateSelectedFootprint } = useSelectedFootprint(
        sceneContext,
        satelliteContext,
        overlaySatellite,
        overlayHostRef,
        isSceneReady,
        overlayVisibility.footprint,
    );
    const updateSelectedFootprintRef = useRef(updateSelectedFootprint);
    useEffect(() => {
        updateSelectedFootprintRef.current = updateSelectedFootprint;
    });

    const { updateSelectedNadir } = useSelectedNadir(
        sceneContext,
        satelliteContext,
        overlaySatellite,
        overlayHostRef,
        isSceneReady,
        overlayVisibility.nadir,
    );
    const updateSelectedNadirRef = useRef(updateSelectedNadir);
    useEffect(() => {
        updateSelectedNadirRef.current = updateSelectedNadir;
    });

    useGroundTrack(
        sceneRef,
        overlaySatellite,
        sceneTimeMsRef,
        clockEpoch,
        displayTime,
        isSceneReady,
        overlayVisibility.groundTrack,
    );

    const { updateSelectedTrail } = useSelectedTrail(
        sceneContext,
        satelliteContext,
        overlaySatellite,
        clockEpoch,
        overlayHostRef,
        isSceneReady,
        overlayVisibility.trail,
    );
    const updateSelectedTrailRef = useRef(updateSelectedTrail);
    useEffect(() => {
        updateSelectedTrailRef.current = updateSelectedTrail;
    });

    const { updateHoverNameLabel } = useHoverNameLabel(
        sceneContext,
        satelliteContext,
        radarLabelSourceRef,
        satelliteLayerVisible,
    );
    const updateHoverNameLabelRef = useRef(updateHoverNameLabel);
    useEffect(() => {
        updateHoverNameLabelRef.current = updateHoverNameLabel;
    });

    const { cancelCameraFly } = useCameraAnimation(
        sceneContext,
        satelliteContext,
        selectedSatellite || null,
        overlayVisibility.orbit && satelliteLayerVisible,
        focusRequestId,
        cameraOrbitMode,
        focusFlightUntilMsRef,
        homeFocusRequest,
        globeEnterRequestId,
        targetEnterRequestId,
        copyOrbitAimWorld,
        sceneTimeMsRef,
        clockEpoch,
        displayTime,
    );

    // POV stands on the ground observer, so a location fix is the only entry
    // requirement — a selected satellite is optional instrumentation.
    const handleCameraOrbitModeChange = useCallback((mode: CameraOrbitModeId) => {
        if (mode === CameraOrbitMode.Pov && !observer) {
            return;
        }
        onCameraOrbitModeChange(mode);
    }, [observer, onCameraOrbitModeChange]);

    // Shared links (including legacy satellite-POV ones) can boot into POV
    // without a fix. Drop back to Home once the location attempt has settled.
    useEffect(() => {
        if (cameraOrbitMode !== CameraOrbitMode.Pov) {
            return;
        }
        if (observer || locationStatus === 'pending') {
            return;
        }
        onCameraOrbitModeChange(DEFAULT_HOME_CAMERA_ORBIT_MODE);
    }, [cameraOrbitMode, observer, locationStatus, onCameraOrbitModeChange]);

    const handleResetCamera = useCallback(() => {
        cancelCameraFly();
        stopFollowImmediately();
        onFollowingChange(false);
        markEarthAsOrbitTarget();
        setIsEarthFocusActive(true);
        const camera = cameraRef.current;
        const controls = controlsRef.current;
        if (camera && controls) {
            resetToOpeningCameraFraming(camera, controls);
        }
    }, [
        cancelCameraFly,
        stopFollowImmediately,
        onFollowingChange,
        markEarthAsOrbitTarget,
        cameraRef,
        controlsRef,
    ]);

    const handleSatelliteClick = useCallback((sat: Satellite) => {
        if (onSatelliteClick) onSatelliteClick(sat);
    }, [onSatelliteClick]);

    const handleFocusSelectedSatellite = useCallback(() => {
        if (!selectedSatellite || !isSelectedInVisibleSet) {
            return;
        }
        setIsEarthFocusActive(false);
        markSatelliteAsOrbitTarget(selectedSatellite.noradId);
        setFocusRequestId((id) => id + 1);
    }, [selectedSatellite, isSelectedInVisibleSet, markSatelliteAsOrbitTarget]);

    const handleEarthClick = useCallback((coords: { lat: number; lng: number }) => {
        setObserverFromClick(coords.lat, coords.lng);
    }, [setObserverFromClick]);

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
        setHomePositionIfUnset(coordinates);
        setLocationStatus('idle');
        return coordinates;
    }, [setObserverLocation, setHomePositionIfUnset]);

    const flyCameraToObserver = useCallback((lat: number, lng: number) => {
        setIsEarthFocusActive(false);
        stopFollowImmediately();
        onFollowingChange(false);
        markHomeAsOrbitTarget();
        setHomeFocusRequest((previous) => ({
            id: (previous?.id ?? 0) + 1,
            lat,
            lng,
        }));
    }, [stopFollowImmediately, onFollowingChange, markHomeAsOrbitTarget]);

    const handleFocusHome = useCallback(async () => {
        if (observer) {
            setHomePosition(observer);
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
        setHomePosition(coordinates);
        flyCameraToObserver(coordinates.lat, coordinates.lng);
    }, [
        observer,
        locationStatus,
        handleUseMyLocation,
        flyCameraToObserver,
        setHomePosition,
    ]);

    const passesResult = usePasses(
        passesTarget,
        homePosition,
        passesMinElevationDeg,
        passesSpanMs,
        activeToolId === 'passes',
        sceneTimeMsRef,
    );

    const stationsPassHint = useStationsPassHint(
        filteredSatellites,
        activeGroups,
        radarTarget?.kind === 'home' ? homePosition : null,
        activeToolId === 'radar',
        sceneTimeMsRef,
    );

    useInteraction(
        sceneContext,
        satelliteContext,
        filteredSatellites,
        handleSatelliteClick,
        undefined,
        handleEarthClick,
        selectedSatellite?.noradId ?? null,
        handleCelestialClick,
        satelliteLayerVisible,
    );

    useEffect(() => {
        onSatelliteFocusReady?.(handleFocusSelectedSatellite);
    }, [handleFocusSelectedSatellite, onSatelliteFocusReady]);

    useEffect(() => {
        onSetRadarTargetReady?.(setRadarTargetToSatellite);
    }, [setRadarTargetToSatellite, onSetRadarTargetReady]);

    useEffect(() => {
        onFindPassesReady?.(openPassesForSatellite);
    }, [openPassesForSatellite, onFindPassesReady]);

    const requestHomeLocation = useCallback(() => {
        void handleFocusHome();
    }, [handleFocusHome]);

    useEffect(() => {
        onRequestHomeLocationReady?.(requestHomeLocation);
    }, [requestHomeLocation, onRequestHomeLocationReady]);

    useEffect(() => {
        onHomePositionChange?.(homePosition);
    }, [homePosition, onHomePositionChange]);

    // The satellite card's Passes tab runs the shared engine off the same ref
    // the rAF loop writes, so no per-frame React state is involved.
    useEffect(() => {
        onSceneTimeRefReady?.(sceneTimeMsRef);
    }, [onSceneTimeRefReady, sceneTimeMsRef]);

    useEffect(() => {
        onSceneDisplayTimeChange?.(displayTime.getTime());
    }, [displayTime, onSceneDisplayTimeChange]);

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
                const nowMs = sceneTimeMsRef.current;
                if (prevScene) {
                    const deltaMs = Math.abs(nowMs - prevScene.timeMs);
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
            onLiveTrackChange?.(propagateSelectedLiveTrack(selected, new Date(sceneTimeMsRef.current)));
        };

        sample();
        const intervalId = window.setInterval(sample, LIVE_TRACK_INTERVAL_MS);
        return () => {
            window.clearInterval(intervalId);
            onLiveTrackChange?.(null);
        };
    }, [selectedSatellite, getInterpolatedScenePositionRef, onLiveTrackChange, sceneTimeMsRef]);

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
            const frameStart = TIME_ANIMATION_STAGES ? beginTimedFrame() : 0;
            let stageStart = frameStart;

            const sceneNowMs = tickSceneClockRef.current(performance.now());
            const now = new Date(sceneNowMs);

            updateSatellitesRef.current();
            if (TIME_ANIMATION_STAGES) {
                stageStart = markFrameStage(FrameStage.Satellites, stageStart);
            }

            if (sceneContext.earthUpdateRef?.current) {
                sceneContext.earthUpdateRef.current(now);
            }
            if (TIME_ANIMATION_STAGES) {
                stageStart = markFrameStage(FrameStage.Earth, stageStart);
            }

            updateFollowRef.current();
            if (TIME_ANIMATION_STAGES) {
                stageStart = markFrameStage(FrameStage.Follow, stageStart);
            }

            applyOrbitPivotRef.current();
            if (TIME_ANIMATION_STAGES) {
                stageStart = markFrameStage(FrameStage.OrbitPivot, stageStart);
            }

            updateRadarRef.current();
            updateHomeMarkerRef.current();
            updatePovEnvironmentRef.current();
            updateCelestialSkyRef.current(now);
            if (TIME_ANIMATION_STAGES) {
                stageStart = markFrameStage(FrameStage.Radar, stageStart);
            }

            updateSelectionRingRef.current(renderer.domElement.clientHeight);
            if (overlayVisibilityRef.current.footprint) {
                updateSelectedFootprintRef.current();
            }
            if (overlayVisibilityRef.current.nadir) {
                updateSelectedNadirRef.current();
            }
            if (overlayVisibilityRef.current.trail) {
                updateSelectedTrailRef.current();
            }
            if (TIME_ANIMATION_STAGES) {
                stageStart = markFrameStage(FrameStage.SelectionRing, stageStart);
            }

            controls.update();
            if (TIME_ANIMATION_STAGES) {
                stageStart = markFrameStage(FrameStage.Controls, stageStart);
            }

            applyOrbitLookRef.current();
            updatePovHudRef.current();
            if (TIME_ANIMATION_STAGES) {
                stageStart = markFrameStage(FrameStage.OrbitLook, stageStart);
            }

            updateHoverNameLabelRef.current(
                renderer.domElement.clientWidth,
                renderer.domElement.clientHeight,
            );
            if (TIME_ANIMATION_STAGES) {
                stageStart = markFrameStage(FrameStage.FovNames, stageStart);
            }

            renderer.render(scene, camera);
            if (TIME_ANIMATION_STAGES) {
                markFrameStage(FrameStage.Render, stageStart);
                recordRendererStats({
                    textures: renderer.info?.memory?.textures ?? 0,
                    geometries: renderer.info?.memory?.geometries ?? 0,
                    drawCalls: renderer.info?.render?.drawCalls ?? 0,
                });
                const published = finishTimedFrame(frameStart, satelliteCountRef.current);
                if (published) {
                    requestGpuTimestampSample(renderer);
                }
            } else if (CONFIG.DEBUG.PERF_LOG) {
                // DEV-only fallback when developer-tools timing is off. Never runs in production builds.
                frames += 1;
                const sampleAt = performance.now();
                if (sampleAt - lastPerfLog >= PERF_SNAPSHOT_INTERVAL_MS) {
                    console.log('[perf] FPS:', frames, 'satellites:', satelliteCountRef.current);
                    frames = 0;
                    lastPerfLog = sampleAt;
                }
            }
        };

        renderer.setAnimationLoop(animate);
        return () => {
            renderer.setAnimationLoop(null);
        };
    }, [isSceneReady, cameraRef, controlsRef, rendererRef, sceneRef, sceneContext.earthUpdateRef]);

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

    // Composite over the live feed instead of dimming the canvas: dropping the
    // background lets the transparent-alpha renderer keep satellites at full
    // brightness. Any camera stop or POV exit restores the opaque backdrop.
    useEffect(() => {
        const scene = sceneRef.current;
        if (!isSceneReady || !scene) {
            return;
        }
        scene.background = isCameraFeedActive ? null : OPAQUE_SCENE_BACKGROUND;
    }, [isSceneReady, isCameraFeedActive, sceneRef]);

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

    const setLayersSheetOpen = useCallback((isOpen: boolean) => {
        setCompactSheet(isOpen ? 'layers' : 'none');
    }, []);
    const closeCompactSheet = useCallback(() => {
        setCompactSheet('none');
    }, []);

    // A new selection is the user asking for the satellite card, which owns the
    // same slot, so whichever sheet is open yields it.
    useEffect(() => {
        setCompactSheet('none');
    }, [selectedSatellite?.noradId]);

    // Deselecting is deliberate, and a filter with no target is a dead switch.
    useEffect(() => {
        if (!selectedSatellite) {
            setIsSelectedSatelliteOnly(false);
        }
    }, [selectedSatellite]);

    const selectedSatelliteOnlyFilter = useMemo<SelectedSatelliteOnlyFilter>(() => ({
        isEnabled: isSelectedSatelliteOnly,
        hasTarget: isSelectedInVisibleSet,
        onToggle: () => setIsSelectedSatelliteOnly((enabled) => !enabled),
    }), [isSelectedSatelliteOnly, isSelectedInVisibleSet]);

    useEffect(() => {
        if (!isCompact) {
            setCompactSheet('none');
        }
    }, [isCompact]);

    useEffect(() => {
        onCompactSheetOpenChange?.(compactSheet !== 'none');
    }, [compactSheet, onCompactSheetOpenChange]);

    const showCoordChip = Boolean(
        observer
        && !isToolHudOpen
        && !selectedSatellite,
    );

    return (
        <SelectedSatelliteOnlyFilterContext.Provider value={selectedSatelliteOnlyFilter}>
        <div
            ref={hudRootRef}
            style={{ position: 'relative', width: '100vw', height: '100dvh', overflow: 'hidden', background: '#000' }}
        >
            {isCameraFeedActive && (
                <video
                    ref={videoRef}
                    autoPlay
                    muted
                    playsInline
                    aria-hidden="true"
                    style={{
                        position: 'absolute',
                        inset: 0,
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        opacity: CONFIG.POV_CAMERA.VIDEO_OPACITY,
                        zIndex: HUD_STACK.CAMERA_FEED_Z_INDEX,
                        pointerEvents: 'none',
                    }}
                />
            )}
            <div
                ref={sceneContext.containerRef}
                style={{
                    position: 'relative',
                    zIndex: HUD_STACK.SCENE_CANVAS_Z_INDEX,
                    width: '100%',
                    height: '100%',
                    touchAction: 'none',
                }}
            />

            {/* The satellite card no longer occupies the top-left corner. */}
            <div
                aria-hidden="true"
                style={{
                    position: 'absolute',
                    top: hudOffsetTopCss(HUD_WATERMARK_TOP_PX),
                    left: hudOffsetLeftCss(HUD_WATERMARK_LEFT_PX),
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

            <AttributionStrip isCompact={isCompact} />

            {cameraOrbitMode === CameraOrbitMode.Pov && (
                <PovCrosshair isLocked={isPovLookLocked} />
            )}

            {cameraOrbitMode === CameraOrbitMode.Pov && isSkyInteriorView && (
                <>
                    <ObserverPovHud
                        snapshot={povObserverSnapshot}
                        isCompact={isCompact}
                        isGyroEnabled={isGyroEnabled}
                        isLockEngaged={isPovLookLocked}
                        isCameraEnabled={isCameraEnabled}
                        isLive={isSceneClockLiveNow}
                    />
                    <OffscreenTargetIndicator
                        label={povIndicatorLabel}
                        writerRef={povIndicatorWriterRef}
                    />
                </>
            )}

            <MapToolbar
                hudRootRef={hudRootRef}
                isCompact={isCompact}
                buttonSizePx={buttonSizePx}
                onResetCamera={handleResetCamera}
                isEarthFocusActive={isEarthFocusActive}
                onFocusHome={handleFocusHome}
                isHomePending={locationStatus === 'pending' && !observer}
                cameraOrbitMode={cameraOrbitMode}
                canEnterPov={Boolean(observer)}
                onCameraOrbitModeChange={handleCameraOrbitModeChange}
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
                    setIsEarthFocusActive(false);
                    markSatelliteAsOrbitTarget(selectedSatellite.noradId);
                    cancelCameraFly();
                    onFollowingChange(true);
                }}
                isSkyInteriorView={isSkyInteriorView}
                isPovLookLocked={isPovLookLocked}
                canLockPov={Boolean(selectedSatellite && isSelectedInVisibleSet)}
                onPovLookLockToggle={() => {
                    setPovLookLocked(!isPovLookLocked);
                }}
                isGyroEnabled={isGyroEnabled}
                canEnableGyro={canEnableGyro}
                gyroButtonTitle={gyroButtonTitle}
                onGyroToggle={() => {
                    void toggleGyro();
                }}
                isCameraEnabled={isCameraEnabled}
                canEnableCamera={canEnableCamera}
                cameraButtonTitle={cameraButtonTitle}
                onCameraToggle={() => {
                    if (!isCameraEnabled && !isGyroEnabled) {
                        void toggleGyro();
                    }
                    void toggleCamera();
                }}
                onCloseCompactSheet={closeCompactSheet}
                activeToolId={activeToolId}
                onToolSelect={(toolId) => {
                    activateTool(toolId);
                }}
            />

            {activeToolId === 'radar' && (
                <RadarHud
                    radarTarget={radarTarget}
                    homePosition={homePosition}
                    satLocation={radarSatLocation}
                    nearby={radarNearby}
                    selectedNoradId={selectedSatellite?.noradId ?? null}
                    onNearbyClick={handleRadarNearbyClick}
                    onUseMyLocation={() => {
                        void handleUseMyLocation();
                    }}
                    locationStatus={locationStatus}
                    passHint={stationsPassHint}
                    onPassHintClick={handleRadarNearbyClick}
                    onClose={() => activateTool('radar')}
                />
            )}

            <PassesPanel
                isOpen={activeToolId === 'passes'}
                result={passesResult}
                target={passesTarget}
                homePosition={homePosition}
                nowMs={sceneClock.displayTime.getTime()}
                onTargetPick={setPassesTarget}
                onTargetClear={clearPassesTarget}
                minElevationDeg={passesMinElevationDeg}
                onMinElevationChange={setPassesMinElevationDeg}
                spanMs={passesSpanMs}
                onSpanChange={setPassesSpanMs}
                onClose={() => activateTool('passes')}
            />

            <LayersDock
                hudRootRef={hudRootRef}
                isCompactSheetOpen={compactSheet === 'layers'}
                onCompactSheetOpenChange={setLayersSheetOpen}
                earthLayer={earthLayer}
                borderMode={borderMode}
                wireframeEnabled={wireframeEnabled}
                onEarthLayerChange={setEarthLayer}
                onBorderModeChange={setBorderMode}
                onWireframeChange={setWireframeEnabled}
                satelliteLayerVisible={satelliteLayerVisible}
                onSatelliteLayerVisibleChange={setSatelliteLayerVisible}
                colorMode={satelliteColorMode}
                onColorModeChange={setSatelliteColorMode}
                allOrbitsEnabled={allOrbitsEnabled}
                onAllOrbitsToggle={() => setAllOrbitsEnabled((enabled) => !enabled)}
                activeGroups={activeGroups}
                onToggleGroup={toggleGroup}
                onSetGroups={onActiveGroupsChange}
                groups={satelliteGroups}
                groupsStatus={groupsStatus}
                onRetryGroups={() => setGroupsFetchNonce((nonce) => nonce + 1)}
                listStatus={listStatus}
                satelliteCount={filteredSatellites.length}
                onRetryFetch={() => setListFetchNonce((nonce) => nonce + 1)}
                groupLegendRows={groupLegendRows}
                skyLayerVisible={skyLayerVisible}
                onSkyLayerVisibleChange={setSkyLayerVisible}
                starsEnabled={starsEnabled}
                onStarsToggle={() => setStarsEnabled((enabled) => !enabled)}
                starLimitingMagnitude={starLimitingMagnitude}
                onStarLimitingMagnitudeChange={setStarLimitingMagnitude}
                povGridVisible={povGridVisible}
                onPovGridVisibleChange={setPovGridVisible}
                isPovActive={isSkyInteriorView}
            />

            <Clock
                hudRootRef={hudRootRef}
                isCompact={isCompact}
                time={displayTime}
                rate={sceneRate}
                paused={scenePaused}
                liveTracking={liveTracking}
                onSelectPreset={applyScenePreset}
                onGoLive={goSceneLive}
                coordinateLabel={showCoordChip && observer
                    ? formatObserverCoordinates(observer.lat, observer.lng)
                    : null}
            />
        </div>
        </SelectedSatelliteOnlyFilterContext.Provider>
    );
};

export default ThreeScene;
