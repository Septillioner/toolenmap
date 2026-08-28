import React from 'react';
import { CONFIG } from '../../../../config';
import { useHudLayout } from '../hooks/useHudLayout';
import type { PassesResult } from '../hooks/usePasses';
import type { ObserverLocation } from '../tools/types';
import ToolHud from '../tools/ToolHud';
import { formatObserverCoordinates } from '../../../../utils/observerLocation';
import type { SatellitePass } from '../../../../utils/satellitePasses';
import {
    HUD_COLORS,
    HUD_FONT,
    TOOL_HUD,
    dropupButtonStyle,
} from './toolbarStyles';
import {
    HUD_FOCUSABLE_CLASS,
    toolHudStackedRowStyle,
    toolHudTableHeaderStyle,
    toolHudTableNameStyle,
    toolHudTableNumberStyle,
    toolHudTableRowStyle,
} from './toolHudChrome';

const TITLE_LABEL = 'Passes';
const HINT_NO_STATION = 'Press Home or Set as My Location';
const HINT_NO_TARGET = 'Open from a satellite card to pin a target';
const EARTH_KIND_LABEL = 'Earth';
const KIND_VALUE_SEPARATOR = ' \u00b7 ';
const NORAD_LABEL = 'NORAD';
const NOW_BADGE = 'NOW';
const AZIMUTH_ARROW = ' \u2192 ';
const DEGREE_SYMBOL = '\u00b0';
const COLUMN_AOS_LABEL = 'AOS';
const COLUMN_MAX_ELEVATION_LABEL = 'Max el';
const COLUMN_DURATION_LABEL = 'Dur';
const COLUMN_LOS_LABEL = 'LOS';
const SPAN_LABELS = ['24h', '3d', '7d'] as const;
const TLE_EPOCH_PREFIX = 'TLE';
const TLE_EPOCH_SUFFIX = 'd old';

const PASSES_GRID_COLUMNS = 'minmax(0, 1fr) 56px 56px';
const ELEVATION_DECIMALS = 0;
const AZIMUTH_DECIMALS = 0;
const EPOCH_AGE_DECIMALS = 1;
const MS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;
const CLOCK_PAD = 2;
const UTC_HH_MM_START = 11;
const UTC_HH_MM_END = 16;

const localTimeFormat = new Intl.DateTimeFormat(undefined, {
    hour: '2-digit',
    minute: '2-digit',
});
const localDateFormat = new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
});

const formatLocalTime = (atMs: number): string => localTimeFormat.format(new Date(atMs));

const formatLocalDate = (atMs: number): string => localDateFormat.format(new Date(atMs));

const formatUtcTime = (atMs: number): string =>
    new Date(atMs).toISOString().slice(UTC_HH_MM_START, UTC_HH_MM_END);

const formatDuration = (durationMs: number): string => {
    const totalSeconds = Math.max(0, Math.round(durationMs / MS_PER_SECOND));
    const minutes = Math.floor(totalSeconds / SECONDS_PER_MINUTE);
    const seconds = totalSeconds % SECONDS_PER_MINUTE;
    return `${minutes}:${String(seconds).padStart(CLOCK_PAD, '0')}`;
};

const formatDegrees = (degrees: number, decimals: number): string =>
    `${degrees.toFixed(decimals)}${DEGREE_SYMBOL}`;

const formatAzimuthTrack = (pass: SatellitePass): string => [
    pass.aosAzimuthDeg,
    pass.tcaAzimuthDeg,
    pass.losAzimuthDeg,
].map((azimuth) => formatDegrees(azimuth, AZIMUTH_DECIMALS)).join(AZIMUTH_ARROW);

const spanLabel = (spanMs: number): string => {
    const index = CONFIG.PASSES.SPAN_OPTIONS_MS.findIndex((option) => option === spanMs);
    return SPAN_LABELS[index] ?? SPAN_LABELS[0];
};

interface PassesHudProps {
    result: PassesResult;
    homePosition: ObserverLocation | null;
    targetNoradId: number | null;
    minElevationDeg: number;
    onMinElevationChange: (minElevationDeg: number) => void;
    spanMs: number;
    onSpanChange: (spanMs: number) => void;
    onPassClick: (noradId: number) => void;
    onClose: () => void;
}

const segmentRowStyle: React.CSSProperties = {
    display: 'flex',
    gap: `${TOOL_HUD.TABLE_COL_GAP_PX}px`,
    flexShrink: 0,
};

const mutedTextStyle: React.CSSProperties = {
    fontSize: `${TOOL_HUD.MUTED_SIZE_PX}px`,
    color: HUD_COLORS.TEXT_MUTED,
    fontVariantNumeric: 'tabular-nums',
    fontFamily: HUD_FONT.NUMERIC,
    flexShrink: 0,
};

const PassesHud: React.FC<PassesHudProps> = ({
    result,
    homePosition,
    targetNoradId,
    minElevationDeg,
    onMinElevationChange,
    spanMs,
    onSpanChange,
    onPassClick,
    onClose,
}) => {
    const { isCompact } = useHudLayout();
    const { target, passes, tleEpochAgeDays, isStaleTle } = result;
    const metaLabel = targetNoradId == null
        ? TITLE_LABEL
        : `${NORAD_LABEL} ${targetNoradId}`;

    let statusLine = HINT_NO_TARGET;
    if (!homePosition) {
        statusLine = HINT_NO_STATION;
    } else if (target) {
        statusLine = `${EARTH_KIND_LABEL}${KIND_VALUE_SEPARATOR}`
            + formatObserverCoordinates(homePosition.lat, homePosition.lng);
    }

    const emptyLabel = `No passes above ${formatDegrees(minElevationDeg, ELEVATION_DECIMALS)}`
        + ` in ${spanLabel(spanMs)}`;
    const hasQuery = homePosition != null && target != null;

    return (
        <ToolHud title={target?.name ?? TITLE_LABEL} meta={metaLabel} onClose={onClose}>
            <div style={{ ...mutedTextStyle, color: hasQuery ? HUD_COLORS.TEXT : HUD_COLORS.TEXT_MUTED }}>
                {statusLine}
            </div>

            <div style={segmentRowStyle}>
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
            </div>

            <div style={segmentRowStyle}>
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

            {tleEpochAgeDays != null && (
                <div style={{ ...mutedTextStyle, color: isStaleTle ? HUD_COLORS.ERROR : HUD_COLORS.TEXT_MUTED }}>
                    {`${TLE_EPOCH_PREFIX} ${tleEpochAgeDays.toFixed(EPOCH_AGE_DECIMALS)} ${TLE_EPOCH_SUFFIX}`}
                </div>
            )}

            <div
                role="table"
                aria-label={TITLE_LABEL}
                style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: `${TOOL_HUD.TABLE_ROW_GAP_PX}px`,
                    minHeight: 0,
                }}
            >
                {hasQuery && passes.length === 0 && (
                    <div style={mutedTextStyle}>{emptyLabel}</div>
                )}

                {passes.length > 0 && !isCompact && (
                    <div role="row" style={{ ...toolHudTableHeaderStyle, gridTemplateColumns: PASSES_GRID_COLUMNS }}>
                        <span role="columnheader" style={{ fontFamily: HUD_FONT.FAMILY }}>
                            {COLUMN_AOS_LABEL}
                        </span>
                        <span role="columnheader" style={{ textAlign: 'right' }}>
                            {COLUMN_MAX_ELEVATION_LABEL}
                        </span>
                        <span role="columnheader" style={{ textAlign: 'right' }}>
                            {COLUMN_DURATION_LABEL}
                        </span>
                    </div>
                )}

                {passes.map((pass) => {
                    const aosLine = pass.isInProgress
                        ? NOW_BADGE
                        : `${formatLocalDate(pass.aosMs)} ${formatLocalTime(pass.aosMs)}`;
                    const detailLine = `${formatUtcTime(pass.aosMs)}Z`
                        + KIND_VALUE_SEPARATOR + formatAzimuthTrack(pass)
                        + KIND_VALUE_SEPARATOR + `${COLUMN_LOS_LABEL} ${formatLocalTime(pass.losMs)}`;
                    const elevationCell = formatDegrees(pass.maxElevationDeg, ELEVATION_DECIMALS);
                    const durationCell = formatDuration(pass.durationMs);
                    const rowTitle = `${new Date(pass.aosMs).toUTCString()}`;

                    if (isCompact) {
                        return (
                            <button
                                key={pass.aosMs}
                                type="button"
                                className={HUD_FOCUSABLE_CLASS}
                                title={rowTitle}
                                onClick={() => target && onPassClick(target.noradId)}
                                style={toolHudStackedRowStyle(pass.isInProgress)}
                            >
                                <span style={toolHudTableNameStyle}>
                                    {`${aosLine}  ${elevationCell}  ${durationCell}`}
                                </span>
                                <span style={{ ...mutedTextStyle, ...toolHudTableNameStyle }}>
                                    {detailLine}
                                </span>
                            </button>
                        );
                    }

                    return (
                        <button
                            key={pass.aosMs}
                            type="button"
                            role="row"
                            className={HUD_FOCUSABLE_CLASS}
                            title={rowTitle}
                            onClick={() => target && onPassClick(target.noradId)}
                            style={{
                                ...toolHudTableRowStyle(pass.isInProgress, isCompact),
                                gridTemplateColumns: PASSES_GRID_COLUMNS,
                            }}
                        >
                            <span role="cell" style={{ ...toolHudTableNameStyle, display: 'flex', flexDirection: 'column' }}>
                                <span>{aosLine}</span>
                                <span style={{ ...mutedTextStyle, ...toolHudTableNameStyle }}>{detailLine}</span>
                            </span>
                            <span role="cell" style={toolHudTableNumberStyle}>{elevationCell}</span>
                            <span role="cell" style={toolHudTableNumberStyle}>{durationCell}</span>
                        </button>
                    );
                })}
            </div>
        </ToolHud>
    );
};

export default PassesHud;
