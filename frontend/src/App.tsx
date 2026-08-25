import React, { useCallback, useState } from 'react';
import ThreeScene from './components/Map/ThreeScene';
import DraggablePanel from './components/UI/DraggablePanel';
import Clock from './components/UI/Clock';
import LoadingScreen, { APP_LOADING_ELEMENT_ID } from './components/UI/LoadingScreen';
import SatelliteInfo from './components/UI/SatelliteInfo';
import { searchSatellites } from './services/api';
import { mapSatelliteData } from './types/satellite';
import type { Satellite, RawSatelliteData, SatelliteLiveTrack } from './types/satellite';

const SEARCH_RESULT_LIMIT = 100;
const SEARCH_MIN_QUERY_LENGTH = 2;
const SEARCH_DEBOUNCE_MS = 300;
const SEARCH_SELECTED_COLOR = '#4db2ff';
const SEARCH_SELECTED_BACKGROUND = 'rgba(77, 178, 255, 0.1)';
const SEARCH_SUBTITLE_COLOR = '#888';
const SEARCH_LOAD_ERROR_MESSAGE = 'Failed to load satellites.';

function App() {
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
  const [isFollowing, setIsFollowing] = useState(false);
  const [enableSatelliteGroup, setEnableSatelliteGroup] = useState<
    ((groupId: string) => void) | undefined
  >(undefined);
  const [isMapReady, setIsMapReady] = useState(false);

  const handleMapReady = useCallback(() => {
    setIsMapReady(true);
  }, []);

  const handleEnableGroupReady = useCallback((handler: (groupId: string) => void) => {
    setEnableSatelliteGroup(() => handler);
  }, []);

  const selectSatellite = (sat: Satellite | null) => {
    setSelectedSatellite(sat);
    setIsSelectedInVisibleSet(true);
    setLiveTrack(null);
    if (!sat) {
      setIsFollowing(false);
    }
  };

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

  let searchBody: React.ReactNode;
  if (!isSearchQueryReady) {
    searchBody = (
      <div style={{ fontSize: '0.9rem', color: '#aaa' }}>
        Type to search...
      </div>
    );
  } else if (isSearchPending) {
    searchBody = (
      <div style={{ fontSize: '0.9rem', color: '#aaa' }}>
        Loading...
      </div>
    );
  } else if (searchError) {
    searchBody = (
      <div style={{ fontSize: '0.9rem', color: '#aaa' }}>
        <div>{searchError}</div>
        <button
          type="button"
          onClick={retrySearch}
          style={{
            marginTop: '8px',
            padding: '6px 10px',
            background: 'rgba(0,0,0,0.3)',
            border: '1px solid #444',
            borderRadius: '6px',
            color: 'white',
            cursor: 'pointer'
          }}
        >
          Retry
        </button>
      </div>
    );
  } else if (visibleResults.length === 0) {
    searchBody = (
      <div style={{ fontSize: '0.9rem', color: '#aaa' }}>
        No satellites found.
      </div>
    );
  } else {
    searchBody = (
      <>
        <div style={{ fontSize: '0.9rem', color: '#aaa', marginBottom: '8px' }}>
          {`Showing ${shownCount} of ${matchCount} (max ${SEARCH_RESULT_LIMIT})`}
        </div>
        <ul style={{ listStyle: 'none', padding: 0 }}>
          {visibleResults.map((sat) => {
            const isSelected = selectedSatellite?.noradId === sat.noradId;
            return (
              <li key={sat.noradId ?? sat.id}
                onClick={() => selectSatellite(sat)}
                style={{
                  padding: '8px',
                  borderBottom: '1px solid rgba(255,255,255,0.1)',
                  cursor: 'pointer',
                  color: isSelected ? SEARCH_SELECTED_COLOR : '#eee',
                  backgroundColor: isSelected ? SEARCH_SELECTED_BACKGROUND : 'transparent'
                }}>
                <div>{sat.name}</div>
                <div style={{ fontSize: '0.75rem', color: SEARCH_SUBTITLE_COLOR }}>
                  {sat.noradId}
                </div>
              </li>
            );
          })}
        </ul>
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
      />

      <Clock />

      <SatelliteInfo
        satellite={selectedSatellite}
        onClose={() => selectSatellite(null)}
        isInVisibleGroup={isSelectedInVisibleSet}
        onShowInGroup={enableSatelliteGroup}
        liveTrack={liveTrack}
        isFollowing={isFollowing}
        onFollowChange={setIsFollowing}
      />

      <DraggablePanel
        title="Search Satellites"
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
      >
        <input
          type="text"
          placeholder="Name or NORAD ID..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          style={{
            width: '100%',
            padding: '10px',
            background: 'rgba(0,0,0,0.3)',
            border: '1px solid #444',
            borderRadius: '6px',
            color: 'white',
            marginBottom: '10px',
            boxSizing: 'border-box'
          }}
        />
        <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
          {searchBody}
        </div>
      </DraggablePanel>

      {!isMapReady && <LoadingScreen />}

    </div>
  );
}

export default App;
