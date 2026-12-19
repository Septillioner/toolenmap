import React, { useCallback, useEffect, useRef, useState } from 'react';
import ThreeScene from './components/Map/ThreeScene';
import DraggablePanel from './components/UI/DraggablePanel';
import LoadingScreen, { APP_LOADING_ELEMENT_ID, type LoadingPhase } from './components/UI/LoadingScreen';
import SatelliteInfo from './components/UI/SatelliteInfo';
import UnifiedSearchPanel from './components/UI/UnifiedSearchPanel';
import type { ObserverLocation } from './components/Map/ThreeScene/tools/types';
import { getSatelliteByNorad } from './services/api';
import { mapSatelliteData } from './types/satellite';
import type { Satellite, SatelliteLiveTrack } from './types/satellite';
import type { CelestialTarget } from './types/celestial';
import { useHudLayout } from './components/Map/ThreeScene/hooks/useHudLayout';
import type { ToolId } from './components/Map/ThreeScene/tools/types';
import {
  CameraOrbitMode,
  DEFAULT_CAMERA_ORBIT_MODE,
  type CameraOrbitMode as CameraOrbitModeId,
} from './types/camera';
import { useShareableView } from './hooks/useShareableView';
import { parseShareableView, shareableViewHref } from './utils/viewUrl';
import { useSelectedOverlayVisibility } from './components/Map/ThreeScene/hooks/useSelectedOverlayVisibility';

const SEARCH_PANEL_TITLE = 'Search';

function App() {
  const { boot, inbound, inboundGeneration, syncView } = useShareableView();
  const { isCompact } = useHudLayout();
  const { visibility: overlayVisibility, toggleOverlay } = useSelectedOverlayVisibility();
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [selectedSatellite, setSelectedSatellite] = useState<Satellite | null>(null);
  const [celestialTarget, setCelestialTarget] = useState<CelestialTarget | null>(null);
  const [isSelectedInVisibleSet, setIsSelectedInVisibleSet] = useState(true);
  const [liveTrack, setLiveTrack] = useState<SatelliteLiveTrack | null>(null);
  const [isFollowing, setIsFollowing] = useState(boot.follow);
  const [activeGroups, setActiveGroups] = useState<string[]>(() => [...boot.groups]);
  const [activeToolId, setActiveToolId] = useState<ToolId>(boot.tool);
  const [cameraOrbitMode, setCameraOrbitMode] = useState<CameraOrbitModeId>(
    boot.cameraOrbitMode ?? DEFAULT_CAMERA_ORBIT_MODE,
  );
  const [enableSatelliteGroup, setEnableSatelliteGroup] = useState<
    ((groupId: string) => void) | undefined
  >(undefined);
  const [focusSatellite, setFocusSatellite] = useState<(() => void) | undefined>(undefined);
  const [setRadarTarget, setSetRadarTarget] = useState<((noradId: number) => void) | undefined>(undefined);
  const [findPasses, setFindPasses] = useState<((satellite: Satellite) => void) | undefined>(undefined);
  const [requestHomeLocation, setRequestHomeLocation] = useState<(() => void) | undefined>(undefined);
  const [homePosition, setHomePosition] = useState<ObserverLocation | null>(null);
  const [sceneDisplayTimeMs, setSceneDisplayTimeMs] = useState(() => Date.now());
  const sceneTimeMsRef = useRef<React.MutableRefObject<number> | null>(null);
  const [isCompactSheetOpen, setIsCompactSheetOpen] = useState(false);
  const [isMapReady, setIsMapReady] = useState(false);
  const [loadingPhase, setLoadingPhase] = useState<LoadingPhase>('scene');
  const [satFetchFailed, setSatFetchFailed] = useState(false);
  const [releasedGeneration, setReleasedGeneration] = useState(() => (
    boot.satNoradId == null ? 0 : -1
  ));
  const selectedNoradRef = useRef<number | null>(null);
  selectedNoradRef.current = selectedSatellite?.noradId ?? null;

  const handleMapReady = useCallback(() => {
    setIsMapReady(true);
  }, []);

  const handleEnableGroupReady = useCallback((handler: (groupId: string) => void) => {
    setEnableSatelliteGroup(() => handler);
  }, []);

  const handleSatelliteFocusReady = useCallback((handler: () => void) => {
    setFocusSatellite(() => handler);
  }, []);

  const handleSetRadarTargetReady = useCallback((handler: (noradId: number) => void) => {
    setSetRadarTarget(() => handler);
  }, []);

  const handleFindPassesReady = useCallback((handler: (satellite: Satellite) => void) => {
    setFindPasses(() => handler);
  }, []);

  const handleRequestHomeLocationReady = useCallback((handler: () => void) => {
    setRequestHomeLocation(() => handler);
  }, []);

  const handleSceneTimeRefReady = useCallback((ref: React.MutableRefObject<number>) => {
    sceneTimeMsRef.current = ref;
  }, []);

  // A satellite and a sky object are the same slot: "the target". Selecting
  // either releases the other, here, so no downstream consumer has to arbitrate.
  const selectSatellite = useCallback((sat: Satellite | null) => {
    setSelectedSatellite(sat);
    setIsSelectedInVisibleSet(true);
    setLiveTrack(null);
    if (sat) {
      setCelestialTarget(null);
      setIsSearchOpen(false);
      return;
    }
    setIsFollowing(false);
  }, []);

  // Sky objects are read from the observer's horizon, so choosing one from the
  // globe view moves the camera down to the observer that can actually see it.
  const selectCelestialTarget = useCallback((target: CelestialTarget | null) => {
    setCelestialTarget(target);
    if (!target) {
      return;
    }
    setSelectedSatellite(null);
    setIsFollowing(false);
    setIsSearchOpen(false);
    setCameraOrbitMode(CameraOrbitMode.Pov);
  }, []);

  useEffect(() => {
    if (inboundGeneration === 0) {
      return;
    }
    setActiveGroups([...inbound.groups]);
    setActiveToolId(inbound.tool);
    setCameraOrbitMode(inbound.cameraOrbitMode);
    if (inbound.satNoradId == null) {
      selectSatellite(null);
      return;
    }
    setIsFollowing(inbound.follow);
  }, [inbound, inboundGeneration, selectSatellite]);

  useEffect(() => {
    const noradId = inbound.satNoradId;
    setSatFetchFailed(false);
    if (noradId == null) {
      return;
    }
    if (selectedNoradRef.current === noradId) {
      return;
    }

    let cancelled = false;
    const loadSatellite = async () => {
      try {
        const response = await getSatelliteByNorad(noradId);
        const raw = response.data?.satellite;
        if (cancelled) {
          return;
        }
        if (
          selectedNoradRef.current != null
          && selectedNoradRef.current !== noradId
        ) {
          setReleasedGeneration(inboundGeneration);
          return;
        }
        if (!raw) {
          setSatFetchFailed(true);
          setIsFollowing(false);
          return;
        }
        selectSatellite(mapSatelliteData(raw));
      } catch (error) {
        console.error('Failed to load satellite from view URL', error);
        if (!cancelled) {
          setSatFetchFailed(true);
          setIsFollowing(false);
        }
      }
    };

    void loadSatellite();
    return () => {
      cancelled = true;
    };
  }, [inbound.satNoradId, inboundGeneration, selectSatellite]);

  useEffect(() => {
    if (inbound.satNoradId == null) {
      if (inboundGeneration === 0 || selectedSatellite == null) {
        setReleasedGeneration(inboundGeneration);
      }
      return;
    }
    if (selectedSatellite?.noradId === inbound.satNoradId || satFetchFailed) {
      setReleasedGeneration(inboundGeneration);
    }
  }, [inbound.satNoradId, inboundGeneration, selectedSatellite, satFetchFailed]);

  const inboundLocked = inboundGeneration > releasedGeneration;

  useEffect(() => {
    if (inboundLocked) {
      return;
    }
    const currentView = parseShareableView(window.location.search);
    syncView({
      satNoradId: selectedSatellite?.noradId ?? null,
      groups: activeGroups,
      follow: isFollowing,
      tool: activeToolId,
      cameraOrbitMode,
      cameraPose: currentView.cameraPose,
    });
  }, [
    inboundLocked,
    selectedSatellite,
    activeGroups,
    isFollowing,
    activeToolId,
    cameraOrbitMode,
    inboundGeneration,
    syncView,
  ]);

  const viewHref = shareableViewHref({
    ...parseShareableView(window.location.search),
    satNoradId: selectedSatellite?.noradId ?? null,
    groups: activeGroups,
    follow: isFollowing,
    tool: activeToolId,
    cameraOrbitMode,
  });

  React.useEffect(() => {
    document.getElementById(APP_LOADING_ELEMENT_ID)?.remove();
  }, []);


  return (
    <div style={{ width: '100%', height: '100%', overflow: 'hidden', position: 'relative' }}>

      <ThreeScene
        selectedSatellite={selectedSatellite}
        onSatelliteClick={selectSatellite}
        onSearchClick={() => setIsSearchOpen((open) => !open)}
        isSearchOpen={isSearchOpen}
        onSelectedInVisibleSetChange={setIsSelectedInVisibleSet}
        onEnableGroupReady={handleEnableGroupReady}
        onLiveTrackChange={setLiveTrack}
        isFollowing={isFollowing}
        onFollowingChange={setIsFollowing}
        onMapReady={handleMapReady}
        onLoadingPhaseChange={setLoadingPhase}
        activeGroups={activeGroups}
        onActiveGroupsChange={setActiveGroups}
        activeToolId={activeToolId}
        onActiveToolIdChange={setActiveToolId}
        cameraOrbitMode={cameraOrbitMode}
        onCameraOrbitModeChange={setCameraOrbitMode}
        bootCameraPose={boot.cameraPose}
        bootCameraOrbitMode={boot.cameraOrbitMode}
        inboundCameraPose={inbound.cameraPose}
        inboundCameraOrbitMode={inbound.cameraOrbitMode}
        inboundGeneration={inboundGeneration}
        onSatelliteFocusReady={handleSatelliteFocusReady}
        onSetRadarTargetReady={handleSetRadarTargetReady}
        onFindPassesReady={handleFindPassesReady}
        onRequestHomeLocationReady={handleRequestHomeLocationReady}
        onHomePositionChange={setHomePosition}
        celestialTarget={celestialTarget}
        onCelestialTargetChange={selectCelestialTarget}
        onSceneTimeRefReady={handleSceneTimeRefReady}
        onSceneDisplayTimeChange={setSceneDisplayTimeMs}
        onCompactSheetOpenChange={setIsCompactSheetOpen}
        overlayVisibility={overlayVisibility}
      />

      <SatelliteInfo
        satellite={selectedSatellite}
        isHidden={isCompactSheetOpen}
        onClose={() => selectSatellite(null)}
        isInVisibleGroup={isSelectedInVisibleSet}
        onShowInGroup={enableSatelliteGroup}
        liveTrack={liveTrack}
        viewHref={viewHref}
        onFocus={focusSatellite}
        onSetRadarTarget={setRadarTarget}
        onFindPasses={findPasses}
        overlayVisibility={overlayVisibility}
        onOverlayToggle={toggleOverlay}
        homePosition={homePosition}
        sceneTimeMsRef={sceneTimeMsRef.current}
        sceneDisplayTimeMs={sceneDisplayTimeMs}
      />

      <DraggablePanel
        title={SEARCH_PANEL_TITLE}
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
      >
        <UnifiedSearchPanel
          isCompact={isCompact}
          selectedNoradId={selectedSatellite?.noradId ?? null}
          activeGroups={activeGroups}
          onSatelliteSelect={selectSatellite}
          celestialTarget={celestialTarget}
          onCelestialSelect={selectCelestialTarget}
          hasHomeLocation={homePosition != null}
          onRequestHomeLocation={requestHomeLocation}
        />
      </DraggablePanel>

      {!isMapReady && <LoadingScreen phase={loadingPhase} />}

    </div>
  );
}

export default App;
