import React, { useEffect, useState } from 'react';
import { CONFIG } from '../../../../config';
import { searchSatellites } from '../../../../services/api';
import { mapSatelliteData } from '../../../../types/satellite';
import type { RawSatelliteData, Satellite } from '../../../../types/satellite';
import { HUD_COLORS, HUD_FONT, HUD_SEARCH, TOOL_HUD, hudInputStyle } from './toolbarStyles';
import { HUD_FOCUSABLE_CLASS, toolHudActionButtonStyle } from './toolHudChrome';

const SEARCH_PLACEHOLDER = 'Name or NORAD ID...';
const CHANGE_LABEL = 'Change target';
const NORAD_LABEL = 'NORAD';
const TYPE_TO_SEARCH_LABEL = 'Type to search a satellite';
const LOADING_LABEL = 'Loading...';
const NO_RESULTS_LABEL = 'No satellites found.';
const SEARCH_FAILED_LABEL = 'Search failed.';
const RESULT_ROW_CLASS = 'search-result-row';
const RESULT_NAME_CLASS = 'search-result-name';
const RESULT_NORAD_CLASS = 'search-result-norad';
const RESULT_LIST_MAX_HEIGHT_PX = 220;

interface PassesTargetPickerProps {
    target: Satellite | null;
    onTargetPick: (satellite: Satellite) => void;
    onTargetClear: () => void;
}

const hintStyle: React.CSSProperties = {
    fontSize: `${HUD_SEARCH.NAME_SIZE_PX}px`,
    color: HUD_COLORS.TEXT_MUTED,
};

const pinnedRowStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: `${TOOL_HUD.TABLE_COL_GAP_PX}px`,
};

/**
 * Pins the satellite the passes are computed for. Search results already carry
 * the TLE lines, so a picked target needs no follow-up request and stays valid
 * even if its group is not loaded in the scene.
 */
const PassesTargetPicker: React.FC<PassesTargetPickerProps> = ({
    target,
    onTargetPick,
    onTargetClear,
}) => {
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<Satellite[]>([]);
    const [loadedQuery, setLoadedQuery] = useState('');
    const [hasFailed, setHasFailed] = useState(false);

    const trimmedQuery = query.trim();
    const isQueryReady = trimmedQuery.length >= CONFIG.SEARCH.MIN_QUERY_LENGTH;
    const isPending = isQueryReady && loadedQuery !== trimmedQuery;

    useEffect(() => {
        if (target || !isQueryReady) {
            return;
        }

        let cancelled = false;

        const timeoutId = window.setTimeout(async () => {
            try {
                const response = await searchSatellites(trimmedQuery);
                if (cancelled) {
                    return;
                }
                const rows = response.data?.satellites ?? [];
                setResults(rows
                    .slice(0, CONFIG.SEARCH.RESULT_LIMIT)
                    .map((row: RawSatelliteData) => mapSatelliteData(row)));
                setHasFailed(false);
                setLoadedQuery(trimmedQuery);
            } catch (error) {
                console.error('Failed to search satellites for passes', error);
                if (!cancelled) {
                    setHasFailed(true);
                    setLoadedQuery(trimmedQuery);
                }
            }
        }, CONFIG.SEARCH.DEBOUNCE_MS);

        return () => {
            cancelled = true;
            window.clearTimeout(timeoutId);
        };
    }, [trimmedQuery, isQueryReady, target]);

    if (target) {
        return (
            <div style={pinnedRowStyle}>
                <span
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        minWidth: 0,
                        overflow: 'hidden',
                    }}
                >
                    <span
                        style={{
                            fontSize: `${HUD_SEARCH.NAME_SIZE_PX}px`,
                            color: HUD_COLORS.TEXT,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                        }}
                    >
                        {target.name}
                    </span>
                    <span
                        style={{
                            fontSize: `${TOOL_HUD.MUTED_SIZE_PX}px`,
                            color: HUD_COLORS.TEXT_MUTED,
                            fontFamily: HUD_FONT.NUMERIC,
                            fontVariantNumeric: 'tabular-nums',
                        }}
                    >
                        {`${NORAD_LABEL} ${target.noradId}`}
                    </span>
                </span>
                <button
                    type="button"
                    className={HUD_FOCUSABLE_CLASS}
                    onClick={onTargetClear}
                    style={{ ...toolHudActionButtonStyle(false), width: 'auto' }}
                >
                    {CHANGE_LABEL}
                </button>
            </div>
        );
    }

    let resultsBody: React.ReactNode;
    if (!isQueryReady) {
        resultsBody = <div style={hintStyle}>{TYPE_TO_SEARCH_LABEL}</div>;
    } else if (isPending) {
        resultsBody = <div style={hintStyle}>{LOADING_LABEL}</div>;
    } else if (hasFailed) {
        resultsBody = <div style={hintStyle}>{SEARCH_FAILED_LABEL}</div>;
    } else if (results.length === 0) {
        resultsBody = <div style={hintStyle}>{NO_RESULTS_LABEL}</div>;
    } else {
        resultsBody = (
            <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                {results.map((satellite) => (
                    <li
                        key={satellite.noradId ?? satellite.id}
                        className={RESULT_ROW_CLASS}
                        onClick={() => onTargetPick(satellite)}
                    >
                        <div className={RESULT_NAME_CLASS}>{satellite.name}</div>
                        <div className={RESULT_NORAD_CLASS}>{satellite.noradId}</div>
                    </li>
                ))}
            </ul>
        );
    }

    return (
        <>
            <input
                type="text"
                className={HUD_FOCUSABLE_CLASS}
                placeholder={SEARCH_PLACEHOLDER}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                style={hudInputStyle()}
            />
            <div style={{ maxHeight: `${RESULT_LIST_MAX_HEIGHT_PX}px`, overflowY: 'auto' }}>
                {resultsBody}
            </div>
        </>
    );
};

export default PassesTargetPicker;
