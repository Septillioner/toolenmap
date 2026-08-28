import React, { useState } from 'react';
import { CONFIG } from '../../../../config';
import DraggablePanel from '../../../UI/DraggablePanel';
import type { PassesResult } from '../hooks/usePasses';
import type { ObserverLocation } from '../tools/types';
import type { Satellite } from '../../../../types/satellite';
import { formatObserverCoordinates } from '../../../../utils/observerLocation';
import PassesHeroCard from './PassesHeroCard';
import PassesList, {
    type PassesSortDirection,
    type PassesSortKey,
} from './PassesList';
import PassesTargetPicker from './PassesTargetPicker';
import { ELEVATION_DECIMALS, formatDegrees } from './passesFormat';
import {
    PASSES_LAYOUT,
    passesDividerStyle,
    passesLabelStyle,
    passesMutedTextStyle,
} from './passesPanelStyles';
import { HUD_COLORS, TOOL_HUD, dropupButtonStyle } from './toolbarStyles';
import { HUD_FOCUSABLE_CLASS } from './toolHudChrome';

const TITLE_LABEL = 'Passes';
const HINT_NO_STATION = 'Press Home or Set as My Location to place your station.';
const HINT_NO_TARGET = 'Pick a satellite to list its passes.';
const DETAIL_SEPARATOR = ' \u00b7 ';
const TLE_EPOCH_PREFIX = 'TLE';
const TLE_EPOCH_SUFFIX = 'd old';
const MIN_ELEVATION_LEGEND = 'Min height';
const SPAN_LEGEND = 'Next';
const SPAN_LABELS = ['24h', '3d', '7d'] as const;
const EPOCH_AGE_DECIMALS = 1;
const EMPTY_PREFIX = 'No passes above';
const EMPTY_INFIX = 'in the next';

const spanLabel = (spanMs: number): string => {
    const index = CONFIG.PASSES.SPAN_OPTIONS_MS.findIndex((option) => option === spanMs);
    return SPAN_LABELS[index] ?? SPAN_LABELS[0];
};

const sectionStackStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: `${PASSES_LAYOUT.SECTION_GAP_PX}px`,
    minHeight: 0,
};

const filterRowStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: `${TOOL_HUD.TABLE_COL_GAP_PX}px`,
    flexWrap: 'wrap',
    flexShrink: 0,
};

interface PassesPanelProps {
    isOpen: boolean;
    result: PassesResult;
    target: Satellite | null;
    homePosition: ObserverLocation | null;
    nowMs: number;
    onTargetPick: (satellite: Satellite) => void;
    onTargetClear: () => void;
    minElevationDeg: number;
    onMinElevationChange: (minElevationDeg: number) => void;
    spanMs: number;
    onSpanChange: (spanMs: number) => void;
    onClose: () => void;
}

const PassesPanel: React.FC<PassesPanelProps> = ({
    isOpen,
    result,
    target,
    homePosition,
    nowMs,
    onTargetPick,
    onTargetClear,
    minElevationDeg,
    onMinElevationChange,
    spanMs,
    onSpanChange,
    onClose,
}) => {
    const [sortKey, setSortKey] = useState<PassesSortKey>(CONFIG.PASSES.DEFAULT_SORT_KEY);
    const [sortDirection, setSortDirection] = useState<PassesSortDirection>(
        CONFIG.PASSES.DEFAULT_SORT_DIRECTION,
    );

    const handleSortChange = (key: PassesSortKey) => {
        if (key === sortKey) {
            setSortDirection((current) => (current === 'asc' ? 'desc' : 'asc'));
            return;
        }
        setSortKey(key);
        setSortDirection(CONFIG.PASSES.DEFAULT_SORT_DIRECTION);
    };

    const { passes, tleEpochAgeDays, isStaleTle } = result;
    const isReady = homePosition != null && target != null;
    // The hero is always the soonest pass, even when the list is sorted by height.
    const heroPass = passes.length > 0
        ? passes.reduce((soonest, pass) => (pass.aosMs < soonest.aosMs ? pass : soonest))
        : null;

    const emptyLabel = `${EMPTY_PREFIX} ${formatDegrees(minElevationDeg, ELEVATION_DECIMALS)}`
        + ` ${EMPTY_INFIX} ${spanLabel(spanMs)}.`;

    let blockedHint: string | null = null;
    if (homePosition == null) {
        blockedHint = HINT_NO_STATION;
    } else if (target == null) {
        blockedHint = HINT_NO_TARGET;
    }

    return (
        <DraggablePanel title={TITLE_LABEL} isOpen={isOpen} onClose={onClose} variant="wide">
            <div style={sectionStackStyle}>
                <PassesTargetPicker
                    target={target}
                    onTargetPick={onTargetPick}
                    onTargetClear={onTargetClear}
                />

                {homePosition != null && (
                    <div style={passesMutedTextStyle}>
                        {formatObserverCoordinates(homePosition.lat, homePosition.lng)}
                        {tleEpochAgeDays != null && (
                            <span style={{ color: isStaleTle ? HUD_COLORS.ERROR : 'inherit' }}>
                                {DETAIL_SEPARATOR}
                                {`${TLE_EPOCH_PREFIX} ${tleEpochAgeDays.toFixed(EPOCH_AGE_DECIMALS)}${TLE_EPOCH_SUFFIX}`}
                            </span>
                        )}
                    </div>
                )}

                <div style={filterRowStyle}>
                    <span style={passesLabelStyle}>{MIN_ELEVATION_LEGEND}</span>
                    {CONFIG.PASSES.MIN_ELEVATION_OPTIONS_DEG.map((option) => (
                        <button
                            key={option}
                            type="button"
                            className={HUD_FOCUSABLE_CLASS}
                            onClick={() => onMinElevationChange(option)}
                            style={dropupButtonStyle(option === minElevationDeg)}
                        >
                            {formatDegrees(option, ELEVATION_DECIMALS)}
                        </button>
                    ))}

                    <span style={passesDividerStyle} />

                    <span style={passesLabelStyle}>{SPAN_LEGEND}</span>
                    {CONFIG.PASSES.SPAN_OPTIONS_MS.map((option) => (
                        <button
                            key={option}
                            type="button"
                            className={HUD_FOCUSABLE_CLASS}
                            onClick={() => onSpanChange(option)}
                            style={dropupButtonStyle(option === spanMs)}
                        >
                            {spanLabel(option)}
                        </button>
                    ))}
                </div>

                {blockedHint != null && <div style={passesMutedTextStyle}>{blockedHint}</div>}

                {isReady && heroPass == null && (
                    <div style={passesMutedTextStyle}>{emptyLabel}</div>
                )}

                {isReady && heroPass != null && (
                    <>
                        <PassesHeroCard pass={heroPass} nowMs={nowMs} />
                        <PassesList
                            passes={passes}
                            nowMs={nowMs}
                            heroPassAosMs={heroPass.aosMs}
                            sortKey={sortKey}
                            sortDirection={sortDirection}
                            onSortChange={handleSortChange}
                        />
                    </>
                )}
            </div>
        </DraggablePanel>
    );
};

export default PassesPanel;
