import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CONFIG } from '../../config';
import { searchSatellites, searchStars } from '../../services/api';
import { mapSatelliteData, type RawSatelliteData, type Satellite } from '../../types/satellite';
import {
    MOON_TARGET,
    SUN_TARGET,
    starDisplayLabel,
    starTargetFrom,
    type CelestialTarget,
    type StarSearchRow,
} from '../../types/celestial';
import SatelliteSearchResults from './SatelliteSearchResults';
import {
    HUD_COLORS,
    HUD_FONT,
    HUD_MOBILE,
    HUD_SEARCH,
    HUD_TABS,
    hudInputStyle,
} from '../Map/ThreeScene/ui/toolbarStyles';

export type SearchScope = 'all' | 'satellites' | 'sky';

const SCOPES: readonly { id: SearchScope; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'satellites', label: 'Satellites' },
    { id: 'sky', label: 'Sky' },
];

const SEARCH_MIN_QUERY_LENGTH = CONFIG.SEARCH.MIN_QUERY_LENGTH;
const SEARCH_DEBOUNCE_MS = CONFIG.SEARCH.DEBOUNCE_MS;
const SATELLITE_RESULT_LIMIT = CONFIG.SEARCH.RESULT_LIMIT;
const INPUT_PLACEHOLDER = 'Satellite name, NORAD, star name, HIP, HD';
const SATELLITES_GROUP_LABEL = 'Satellites';
const SKY_GROUP_LABEL = 'Sky';
const TYPE_HINT = 'Type to search satellites and the sky.';
const LOADING_TEXT = 'Loading...';
const SATELLITE_ERROR_TEXT = 'Failed to load satellites.';
const STAR_ERROR_TEXT = 'Failed to load sky objects.';
const NO_RESULTS_TEXT = 'No matches.';
const RETRY_LABEL = 'Retry';
const SET_HOME_LABEL = 'Set Home location';
const SET_HOME_HINT = 'Sky targets are read from your observer position.';
const MAGNITUDE_PREFIX = 'mag ';
const MAGNITUDE_DECIMALS = 2;
const HUD_FOCUSABLE_CLASS = 'hud-focusable';
const SECTION_GAP_PX = 10;
const ROW_RADIUS_PX = 4;

/** Sun and Moon are not in the catalog, so they are matched client-side. */
const FIXED_TARGETS: readonly CelestialTarget[] = [SUN_TARGET, MOON_TARGET];

const matchFixedTargets = (query: string): CelestialTarget[] => {
    const needle = query.trim().toLowerCase();
    if (needle === '') {
        return [...FIXED_TARGETS];
    }
    return FIXED_TARGETS.filter((target) => target.label.toLowerCase().startsWith(needle));
};

const hintStyle: React.CSSProperties = {
    fontSize: `${HUD_SEARCH.META_SIZE_PX}px`,
    color: HUD_COLORS.TEXT_MUTED,
};

const groupHeaderStyle: React.CSSProperties = {
    fontSize: `${HUD_FONT.TITLE_SIZE_PX}px`,
    letterSpacing: '1px',
    textTransform: 'uppercase',
    color: HUD_COLORS.TEXT_MUTED,
    marginBottom: `${HUD_SEARCH.ROW_GAP_PX}px`,
};

const actionButtonStyle: React.CSSProperties = {
    ...hudInputStyle(),
    width: 'auto',
    cursor: 'pointer',
    color: HUD_COLORS.ACCENT,
};

const tabStyle = (isActive: boolean, isCompact: boolean): React.CSSProperties => ({
    height: `${isCompact ? HUD_TABS.HEIGHT_COMPACT_PX : HUD_TABS.HEIGHT_PX}px`,
    padding: `0 ${HUD_TABS.PADDING_X_PX}px`,
    background: 'transparent',
    border: 'none',
    borderBottom: `${HUD_TABS.INDICATOR_HEIGHT_PX}px solid ${isActive ? HUD_COLORS.ACCENT : 'transparent'}`,
    color: isActive ? HUD_COLORS.ACCENT : HUD_COLORS.TEXT_MUTED,
    fontFamily: HUD_FONT.FAMILY,
    fontSize: `${HUD_TABS.FONT_SIZE_PX}px`,
    fontWeight: 600,
    cursor: 'pointer',
    outline: 'none',
    touchAction: 'manipulation',
});

const skyRowStyle = (isSelected: boolean): React.CSSProperties => ({
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: `${HUD_SEARCH.META_GAP_PX}px`,
    width: '100%',
    minHeight: `${HUD_MOBILE.MIN_HIT_TARGET_PX}px`,
    padding: `${HUD_SEARCH.ROW_PADDING_Y_PX}px ${HUD_SEARCH.ROW_PADDING_X_PX}px`,
    background: isSelected ? HUD_COLORS.ACCENT_FILL : 'transparent',
    border: 'none',
    borderRadius: `${ROW_RADIUS_PX}px`,
    color: isSelected ? HUD_COLORS.ACCENT : HUD_COLORS.TEXT,
    fontFamily: HUD_FONT.FAMILY,
    fontSize: `${HUD_SEARCH.NAME_SIZE_PX}px`,
    textAlign: 'left',
    cursor: 'pointer',
});

interface UnifiedSearchPanelProps {
    isCompact: boolean;
    selectedNoradId: number | null;
    activeGroups: readonly string[];
    onSatelliteSelect: (satellite: Satellite) => void;
    celestialTarget: CelestialTarget | null;
    onCelestialSelect: (target: CelestialTarget) => void;
    /** Sky targets need an observer; without one the panel offers to set it. */
    hasHomeLocation: boolean;
    onRequestHomeLocation?: () => void;
}

/**
 * One query over both catalogs. The satellite and sky lookups share a debounce
 * and a request generation so a stale response from either side can never land
 * on a newer query.
 */
const UnifiedSearchPanel: React.FC<UnifiedSearchPanelProps> = ({
    isCompact,
    selectedNoradId,
    activeGroups,
    onSatelliteSelect,
    celestialTarget,
    onCelestialSelect,
    hasHomeLocation,
    onRequestHomeLocation,
}) => {
    const [query, setQuery] = useState('');
    const [scope, setScope] = useState<SearchScope>('all');
    const [retryKey, setRetryKey] = useState(0);
    const [satellites, setSatellites] = useState<Satellite[]>([]);
    const [satelliteTotal, setSatelliteTotal] = useState(0);
    const [stars, setStars] = useState<StarSearchRow[]>([]);
    const [hasSatelliteError, setHasSatelliteError] = useState(false);
    const [hasStarError, setHasStarError] = useState(false);
    const [loadedQuery, setLoadedQuery] = useState('');
    const generationRef = useRef(0);

    const trimmedQuery = query.trim();
    const isQueryReady = trimmedQuery.length >= SEARCH_MIN_QUERY_LENGTH;
    const wantsSatellites = scope !== 'sky';
    const wantsSky = scope !== 'satellites';

    useEffect(() => {
        // Results below the minimum length are never read: the body renders the
        // hint instead, and `loadedQuery` keeps the next query marked pending.
        if (!isQueryReady) {
            return;
        }

        const controller = new AbortController();
        const generation = generationRef.current + 1;
        generationRef.current = generation;

        const runSatelliteSearch = async () => {
            if (!wantsSatellites) {
                setSatellites([]);
                setSatelliteTotal(0);
                setHasSatelliteError(false);
                return;
            }
            try {
                const response = await searchSatellites(trimmedQuery);
                if (generationRef.current !== generation) {
                    return;
                }
                const rows = response.data?.satellites ?? [];
                setSatellites(rows.map((row: RawSatelliteData) => mapSatelliteData(row)));
                setSatelliteTotal(response.data?.total ?? rows.length);
                setHasSatelliteError(false);
            } catch (error) {
                if (generationRef.current !== generation) {
                    return;
                }
                console.error('Failed to search satellites', error);
                setHasSatelliteError(true);
            }
        };

        const runStarSearch = async () => {
            if (!wantsSky || trimmedQuery.length < CONFIG.STARS.SEARCH_QUERY_MIN_LENGTH) {
                setStars([]);
                setHasStarError(false);
                return;
            }
            try {
                const response = await searchStars(trimmedQuery, controller.signal);
                if (generationRef.current !== generation) {
                    return;
                }
                setStars(response.data?.stars ?? []);
                setHasStarError(false);
            } catch (error) {
                if (generationRef.current !== generation) {
                    return;
                }
                console.error('Failed to search stars', error);
                setHasStarError(true);
            }
        };

        const timeoutId = window.setTimeout(async () => {
            await Promise.all([runSatelliteSearch(), runStarSearch()]);
            if (generationRef.current === generation) {
                setLoadedQuery(trimmedQuery);
            }
        }, SEARCH_DEBOUNCE_MS);

        return () => {
            window.clearTimeout(timeoutId);
            controller.abort();
        };
    }, [trimmedQuery, isQueryReady, wantsSatellites, wantsSky, retryKey]);

    const fixedMatches = useMemo(
        () => (wantsSky && isQueryReady ? matchFixedTargets(trimmedQuery) : []),
        [wantsSky, isQueryReady, trimmedQuery],
    );

    const isPending = isQueryReady && loadedQuery !== trimmedQuery;
    const visibleSatellites = satellites.slice(0, SATELLITE_RESULT_LIMIT);
    const hasSatelliteRows = wantsSatellites && visibleSatellites.length > 0;
    const hasSkyRows = wantsSky && (fixedMatches.length > 0 || stars.length > 0);

    const handleSkySelect = (target: CelestialTarget) => {
        if (!hasHomeLocation) {
            onRequestHomeLocation?.();
            return;
        }
        onCelestialSelect(target);
    };

    const retry = () => {
        setLoadedQuery('');
        setRetryKey((key) => key + 1);
    };

    let body: React.ReactNode;
    if (!isQueryReady) {
        body = <div style={hintStyle}>{TYPE_HINT}</div>;
    } else if (isPending) {
        body = <div style={hintStyle}>{LOADING_TEXT}</div>;
    } else if (!hasSatelliteRows && !hasSkyRows && !hasSatelliteError && !hasStarError) {
        body = <div style={hintStyle}>{NO_RESULTS_TEXT}</div>;
    } else {
        body = (
            <div style={{ display: 'flex', flexDirection: 'column', gap: `${SECTION_GAP_PX}px` }}>
                {wantsSatellites && (hasSatelliteRows || hasSatelliteError) && (
                    <section aria-label={SATELLITES_GROUP_LABEL}>
                        <div style={groupHeaderStyle}>
                            {`${SATELLITES_GROUP_LABEL} · ${visibleSatellites.length} of ${satelliteTotal}`}
                        </div>
                        {hasSatelliteError ? (
                            <div style={hintStyle}>
                                <div>{SATELLITE_ERROR_TEXT}</div>
                                <button
                                    type="button"
                                    className={HUD_FOCUSABLE_CLASS}
                                    onClick={retry}
                                    style={actionButtonStyle}
                                >
                                    {RETRY_LABEL}
                                </button>
                            </div>
                        ) : (
                            <SatelliteSearchResults
                                results={visibleSatellites}
                                selectedNoradId={selectedNoradId}
                                activeGroups={activeGroups}
                                onSelect={onSatelliteSelect}
                            />
                        )}
                    </section>
                )}

                {wantsSky && (hasSkyRows || hasStarError) && (
                    <section aria-label={SKY_GROUP_LABEL}>
                        <div style={groupHeaderStyle}>{SKY_GROUP_LABEL}</div>

                        {!hasHomeLocation && onRequestHomeLocation && (
                            <div style={{ ...hintStyle, marginBottom: `${HUD_SEARCH.ROW_GAP_PX}px` }}>
                                <div>{SET_HOME_HINT}</div>
                                <button
                                    type="button"
                                    className={HUD_FOCUSABLE_CLASS}
                                    onClick={onRequestHomeLocation}
                                    style={actionButtonStyle}
                                >
                                    {SET_HOME_LABEL}
                                </button>
                            </div>
                        )}

                        {fixedMatches.map((target) => (
                            <button
                                key={target.kind}
                                type="button"
                                className={HUD_FOCUSABLE_CLASS}
                                onClick={() => handleSkySelect(target)}
                                style={skyRowStyle(
                                    celestialTarget?.kind === target.kind
                                    && celestialTarget.starId === null,
                                )}
                            >
                                <span>{target.label}</span>
                            </button>
                        ))}

                        {stars.map((star) => (
                            <button
                                key={star.star_id}
                                type="button"
                                className={HUD_FOCUSABLE_CLASS}
                                onClick={() => handleSkySelect(starTargetFrom(star))}
                                style={skyRowStyle(celestialTarget?.starId === star.star_id)}
                            >
                                <span>{starDisplayLabel(star)}</span>
                                <span style={{ color: HUD_COLORS.TEXT_DIM }}>
                                    {`${MAGNITUDE_PREFIX}${star.magnitude.toFixed(MAGNITUDE_DECIMALS)}`}
                                </span>
                            </button>
                        ))}

                        {hasStarError && <div style={hintStyle}>{STAR_ERROR_TEXT}</div>}
                    </section>
                )}
            </div>
        );
    }

    return (
        <>
            <input
                type="search"
                className={HUD_FOCUSABLE_CLASS}
                placeholder={INPUT_PLACEHOLDER}
                aria-label={INPUT_PLACEHOLDER}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                style={hudInputStyle()}
            />

            <div
                role="tablist"
                aria-label="Search scope"
                style={{
                    display: 'flex',
                    gap: `${HUD_TABS.GAP_PX}px`,
                    borderBottom: `1px solid ${HUD_COLORS.BORDER_MUTED}`,
                    margin: `${HUD_SEARCH.ROW_GAP_PX}px 0`,
                }}
            >
                {SCOPES.map((entry) => (
                    <button
                        key={entry.id}
                        type="button"
                        role="tab"
                        className={HUD_FOCUSABLE_CLASS}
                        aria-selected={scope === entry.id}
                        onClick={() => setScope(entry.id)}
                        style={tabStyle(scope === entry.id, isCompact)}
                    >
                        {entry.label}
                    </button>
                ))}
            </div>

            <div
                style={{
                    maxHeight: isCompact
                        ? `min(${HUD_SEARCH.LIST_MAX_HEIGHT_PX}px, ${HUD_MOBILE.SEARCH_MAX_HEIGHT_VH}vh)`
                        : `${HUD_SEARCH.LIST_MAX_HEIGHT_PX}px`,
                    overflowY: 'auto',
                }}
            >
                {body}
            </div>
        </>
    );
};

export default UnifiedSearchPanel;
