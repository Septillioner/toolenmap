import React, { useCallback, useEffect, useRef, useState } from 'react';
import ThreeScene from './components/Map/ThreeScene';
import DraggablePanel from './components/UI/DraggablePanel';
import LoadingScreen, { APP_LOADING_ELEMENT_ID, type LoadingPhase } from './components/UI/LoadingScreen';
import SatelliteInfo from './components/UI/SatelliteInfo';
import SatelliteSearchResults from './components/UI/SatelliteSearchResults';
import type { ObserverLocation } from './components/Map/ThreeScene/tools/types';
import { getSatelliteByNorad, searchSatellites } from './services/api';
import { mapSatelliteData } from './types/satellite';
import type { Satellite, RawSatelliteData, SatelliteLiveTrack } from './types/satellite';
import { CONFIG } from './config';
import {
    HUD_COLORS,
    HUD_MOBILE,
    HUD_SEARCH,
    hudInputStyle,
} from './components/Map/ThreeScene/ui/toolbarStyles';
import { useHudLayout } from './components/Map/ThreeScene/hooks/useHudLayout';
import type { ToolId } from './components/Map/ThreeScene/tools/types';
import { DEFAULT_CAMERA_ORBIT_MODE, type CameraOrbitMode as CameraOrbitModeId } from './types/camera';
import { useShareableView } from './hooks/useShareableView';
import { parseShareableView, shareableViewHref } from './utils/viewUrl';
import { useSelectedOverlayVisibility } from './components/Map/ThreeScene/hooks/useSelectedOverlayVisibility';

const SEARCH_RESULT_LIMIT = CONFIG.SEARCH.RESULT_LIMIT;
const SEARCH_MIN_QUERY_LENGTH = CONFIG.SEARCH.MIN_QUERY_LENGTH;
const SEARCH_DEBOUNCE_MS = CONFIG.SEARCH.DEBOUNCE_MS;
const SEARCH_LOAD_ERROR_MESSAGE = 'Failed to load satellites.';
const SEARCH_HINT_COLOR = HUD_COLORS.TEXT_MUTED;
const SEARCH_INPUT_MARGIN_BOTTOM_PX = 10;
const SEARCH_INPUT_PADDING_PX = 10;
const SEARCH_RETRY_MARGIN_TOP_PX = 8;
const SEARCH_COUNT_MARGIN_BOTTOM_PX = 8;
const HUD_FOCUSABLE_CLASS = 'hud-focusable';

function App() {
  const { boot, inbound, inboundGeneration, syncView } = useShareableView();
  const { isCompact } = useHudLayout();
  const { visibility: overlayVisibility, toggleOverlay } = useSelectedOverlayVisibility();
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<Satellite[]>([]);
  const [searchTotal, setSearchTotal] = useState(0);
  const [loadedQuery, setLoadedQuery] = useState('');
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchRetryKey, setSearchRetryKey] = useState(0);
  const [selectedSatellite, setSelectedSatellite] = useState<Satellite | null>(null);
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

  const handleSceneTimeRefReady = useCallback((ref: React.MutableRefObject<number>) => {
    sceneTimeMsRef.current = ref;
  }, []);

  // Focus acts on the current selection, so a search-row Focus selects first
  // and defers the camera fly until that selection has landed.
  const [pendingFocusNoradId, setPendingFocusNoradId] = useState<number | null>(null);

  const selectSatellite = useCallback((sat: Satellite | null) => {
    setSelectedSatellite(sat);
    setIsSelectedInVisibleSet(true);
    setLiveTrack(null);
    if (sat) {
      setIsSearchOpen(false);
    }
    if (!sat) {
      setIsFollowing(false);
    }
  }, []);

  const selectAndFocusSatellite = useCallback((sat: Satellite) => {
    selectSatellite(sat);
    setPendingFocusNoradId(sat.noradId);
  }, [selectSatellite]);

  useEffect(() => {
    if (pendingFocusNoradId == null) {
      return;
    }
    if (selectedSatellite?.noradId !== pendingFocusNoradId || !focusSatellite) {
      return;
    }
    setPendingFocusNoradId(null);
    focusSatellite();
  }, [pendingFocusNoradId, selectedSatellite, focusSatellite]);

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

  const retrySearch = () => {
    setSearchError(null);
    setLoadedQuery('');
    setSearchRetryKey((key) => key + 1);
  };

  React.useEffect(() => {
    document.getElementById(APP_LOADING_ELEMENT_ID)?.remove();
  }, []);

  React.useEffect(() => {
    const query = searchTerm.trim();
    if (query.length < SEARCH_MIN_QUERY_LENGTH) {
      return;
    }

    let cancelled = false;
    setSearchError(null);

    const timeoutId = window.setTimeout(async () => {
      try {
        const response = await searchSatellites(query);
        if (cancelled) {
          return;
        }
        const rows = response.data?.satellites ?? [];
        const total = response.data?.total;
        setSearchResults(rows.map((s: RawSatelliteData) => mapSatelliteData(s)));
        setSearchTotal(typeof total === 'number' ? total : rows.length);
        setLoadedQuery(query);
      } catch (error) {
        console.error('Failed to fetch satellites for search', error);
        if (!cancelled) {
          setSearchError(SEARCH_LOAD_ERROR_MESSAGE);
          setLoadedQuery(query);
        }
      }
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [searchTerm, searchRetryKey]);

  const trimmedQuery = searchTerm.trim();
  const isSearchQueryReady = trimmedQuery.length >= SEARCH_MIN_QUERY_LENGTH;
  const isSearchPending = isSearchQueryReady && loadedQuery !== trimmedQuery;
  const visibleResults = searchResults.slice(0, SEARCH_RESULT_LIMIT);
  const shownCount = visibleResults.length;
  const matchCount = searchTotal;

  const searchHintStyle: React.CSSProperties = {
    fontSize: `${HUD_SEARCH.NAME_SIZE_PX}px`,
    color: SEARCH_HINT_COLOR,
  };

  let searchBody: React.ReactNode;
  if (!isSearchQueryReady) {
    searchBody = (
      <div style={searchHintStyle}>
        Type to search...
      </div>
    );
  } else if (isSearchPending) {
    searchBody = (
      <div style={searchHintStyle}>
        Loading...
      </div>
    );
  } else if (searchError) {
    searchBody = (
      <div style={searchHintStyle}>
        <div>{searchError}</div>
        <button
          type="button"
          className={HUD_FOCUSABLE_CLASS}
          onClick={retrySearch}
          style={{
            ...hudInputStyle(),
            width: 'auto',
            marginTop: `${SEARCH_RETRY_MARGIN_TOP_PX}px`,
            cursor: 'pointer',
          }}
        >
          Retry
        </button>
      </div>
    );
  } else if (visibleResults.length === 0) {
    searchBody = (
      <div style={searchHintStyle}>
        No satellites found.
      </div>
    );
  } else {
    searchBody = (
      <>
        <div style={{ ...searchHintStyle, marginBottom: `${SEARCH_COUNT_MARGIN_BOTTOM_PX}px` }}>
          {`${shownCount} of ${matchCount}`}
        </div>
        <SatelliteSearchResults
          results={visibleResults}
          selectedNoradId={selectedSatellite?.noradId ?? null}
          activeGroups={activeGroups}
          onSelect={selectSatellite}
          onFocus={selectAndFocusSatellite}
          onFindPasses={findPasses}
        />
      </>
    );
  }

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
        onHomePositionChange={setHomePosition}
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
        title="Search Satellites"
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
      >
        <input
          type="text"
          className={HUD_FOCUSABLE_CLASS}
          placeholder="Name or NORAD ID..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          style={{
            ...hudInputStyle(),
            padding: `${SEARCH_INPUT_PADDING_PX}px`,
            marginBottom: `${SEARCH_INPUT_MARGIN_BOTTOM_PX}px`,
          }}
        />
        <div style={{
          maxHeight: isCompact
            ? `min(${HUD_SEARCH.LIST_MAX_HEIGHT_PX}px, ${HUD_MOBILE.SEARCH_MAX_HEIGHT_VH}vh)`
            : `${HUD_SEARCH.LIST_MAX_HEIGHT_PX}px`,
          overflowY: 'auto',
        }}>
          {searchBody}
        </div>
      </DraggablePanel>

      {!isMapReady && <LoadingScreen phase={loadingPhase} />}

    </div>
  );
}

export default App;
