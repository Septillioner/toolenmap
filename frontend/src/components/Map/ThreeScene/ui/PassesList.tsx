import React, { useMemo } from 'react';
import { useHudLayout } from '../hooks/useHudLayout';
import type { SatellitePass } from '../../../../utils/satellitePasses';
import {
    ELEVATION_DECIMALS,
    elevationBarFraction,
    formatAzimuthDegrees,
    formatAzimuthTrack,
    formatDayHeading,
    formatDegrees,
    formatDuration,
    formatLocalTime,
} from './passesFormat';
import {
    PASSES_LAYOUT,
    passesElevationBarFillStyle,
    passesElevationBarTrackStyle,
    passesLabelStyle,
    passesMutedTextStyle,
    passesNumericStyle,
} from './passesPanelStyles';
import { HUD_COLORS, HUD_FONT, TOOL_HUD, dropupButtonStyle } from './toolbarStyles';
import { HUD_FOCUSABLE_CLASS } from './toolHudChrome';

export type PassesSortKey = 'aos' | 'maxElevation' | 'duration';
export type PassesSortDirection = 'asc' | 'desc';

const SORT_LEGEND = 'Sort';
const SORT_TIME_LABEL = 'Time';
const SORT_HEIGHT_LABEL = 'Height';
const SORT_LENGTH_LABEL = 'Length';
const TIME_RANGE_ARROW = ' \u2192 ';
const ASCENDING_ARROW = ' \u2191';
const DESCENDING_ARROW = ' \u2193';
const DETAIL_SEPARATOR = ' \u00b7 ';
const CHRONOLOGICAL_SORT_KEY: PassesSortKey = 'aos';

const TIME_RANGE_COL = 'minmax(min-content, 1fr)';
const DURATION_COL_PX = 64;
const ELEVATION_COL_PX = 56;
const AZIMUTH_COL = 'minmax(0, 1.1fr)';
/**
 * The AOS -> LOS range is `white-space: nowrap`, so a `minmax(0, ...)` track let
 * it shrink below its own text and paint over the duration column once the list
 * moved into the 340px satellite card tab. Its track is pinned to `min-content`
 * and the azimuth track absorbs the squeeze instead: compass points wrap onto a
 * second line, which is the field that survives wrapping best.
 */
const LIST_GRID_COLUMNS =
    `${TIME_RANGE_COL} ${DURATION_COL_PX}px ${ELEVATION_COL_PX}px ${AZIMUTH_COL}`;
const ROW_PADDING_Y_PX = 6;

const SORT_OPTIONS: readonly { key: PassesSortKey; label: string }[] = [
    { key: CHRONOLOGICAL_SORT_KEY, label: SORT_TIME_LABEL },
    { key: 'maxElevation', label: SORT_HEIGHT_LABEL },
    { key: 'duration', label: SORT_LENGTH_LABEL },
];

const sortValue = (pass: SatellitePass, key: PassesSortKey): number => {
    if (key === 'maxElevation') {
        return pass.maxElevationDeg;
    }
    if (key === 'duration') {
        return pass.durationMs;
    }
    return pass.aosMs;
};

const sortArrow = (
    key: PassesSortKey,
    sortKey: PassesSortKey,
    sortDirection: PassesSortDirection,
): string => {
    if (key !== sortKey) {
        return '';
    }
    return sortDirection === 'asc' ? ASCENDING_ARROW : DESCENDING_ARROW;
};

interface PassRow {
    pass: SatellitePass;
    /** Set only on the first pass of each local day, null otherwise. */
    dayHeading: string | null;
}

const buildRows = (
    passes: SatellitePass[],
    sortKey: PassesSortKey,
    sortDirection: PassesSortDirection,
    isGrouped: boolean,
    nowMs: number,
): PassRow[] => {
    const direction = sortDirection === 'asc' ? 1 : -1;
    const sorted = [...passes].sort(
        (left, right) => (sortValue(left, sortKey) - sortValue(right, sortKey)) * direction,
    );

    return sorted.map((pass, index) => {
        if (!isGrouped) {
            return { pass, dayHeading: null };
        }
        const heading = formatDayHeading(pass.aosMs, nowMs);
        const previous = index === 0
            ? null
            : formatDayHeading(sorted[index - 1].aosMs, nowMs);
        return { pass, dayHeading: heading === previous ? null : heading };
    });
};

const formatTimeRange = (pass: SatellitePass): string =>
    `${formatLocalTime(pass.aosMs)}${TIME_RANGE_ARROW}${formatLocalTime(pass.losMs)}`;

interface PassesListProps {
    passes: SatellitePass[];
    nowMs: number;
    /** AOS of the pass shown in the hero card, so the list can mark it. */
    heroPassAosMs: number | null;
    sortKey: PassesSortKey;
    sortDirection: PassesSortDirection;
    onSortChange: (key: PassesSortKey) => void;
}

const PassesList: React.FC<PassesListProps> = ({
    passes,
    nowMs,
    heroPassAosMs,
    sortKey,
    sortDirection,
    onSortChange,
}) => {
    const { isCompact } = useHudLayout();

    // Day headings only make sense while the list runs in time order; on any
    // other sort they would group rows that are not actually adjacent in time.
    const isGrouped = sortKey === CHRONOLOGICAL_SORT_KEY && sortDirection === 'asc';

    const rows = useMemo(
        () => buildRows(passes, sortKey, sortDirection, isGrouped, nowMs),
        [passes, sortKey, sortDirection, isGrouped, nowMs],
    );

    const rowStyle = (isHero: boolean): React.CSSProperties => ({
        display: isCompact ? 'flex' : 'grid',
        flexDirection: 'column',
        gridTemplateColumns: LIST_GRID_COLUMNS,
        columnGap: `${TOOL_HUD.TABLE_COL_GAP_PX}px`,
        rowGap: 2,
        alignItems: isCompact ? 'stretch' : 'center',
        padding: `${ROW_PADDING_Y_PX}px 0`,
        paddingLeft: `${PASSES_LAYOUT.ROW_GAP_PX}px`,
        borderLeft: `${PASSES_LAYOUT.ACTIVE_EDGE_WIDTH_PX}px solid ${isHero ? HUD_COLORS.ACCENT : 'transparent'}`,
        borderBottom: `1px solid ${HUD_COLORS.BORDER_MUTED}`,
        minWidth: 0,
    });

    const barStyle: React.CSSProperties = {
        ...passesElevationBarTrackStyle(
            isCompact ? PASSES_LAYOUT.BAR_HEIGHT_COMPACT_PX : PASSES_LAYOUT.BAR_HEIGHT_PX,
        ),
        display: 'block',
        width: '100%',
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
            <div
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: `${TOOL_HUD.TABLE_COL_GAP_PX}px`,
                    flexWrap: 'wrap',
                    flexShrink: 0,
                    paddingBottom: `${PASSES_LAYOUT.ROW_GAP_PX}px`,
                }}
            >
                <span style={passesLabelStyle}>{SORT_LEGEND}</span>
                {SORT_OPTIONS.map((option) => (
                    <button
                        key={option.key}
                        type="button"
                        className={HUD_FOCUSABLE_CLASS}
                        onClick={() => onSortChange(option.key)}
                        style={dropupButtonStyle(option.key === sortKey)}
                    >
                        {`${option.label}${sortArrow(option.key, sortKey, sortDirection)}`}
                    </button>
                ))}
            </div>

            {rows.map(({ pass, dayHeading }) => {
                const isHero = pass.aosMs === heroPassAosMs;
                const elevationLabel = formatDegrees(pass.maxElevationDeg, ELEVATION_DECIMALS);
                const compassTrack = formatAzimuthTrack(pass);

                return (
                    <React.Fragment key={pass.aosMs}>
                        {dayHeading != null && (
                            <div
                                style={{
                                    ...passesLabelStyle,
                                    paddingTop: `${PASSES_LAYOUT.CARD_GAP_PX}px`,
                                    paddingBottom: `${PASSES_LAYOUT.ROW_GAP_PX}px`,
                                    color: HUD_COLORS.TEXT_MUTED,
                                }}
                            >
                                {dayHeading}
                            </div>
                        )}
                        <div style={rowStyle(isHero)}>
                            <span
                                style={{
                                    ...passesNumericStyle,
                                    fontSize: `${HUD_FONT.NAME_SIZE_PX}px`,
                                    color: HUD_COLORS.TEXT,
                                }}
                            >
                                {formatTimeRange(pass)}
                            </span>

                            {isCompact ? (
                                <span style={{ ...passesMutedTextStyle, ...passesNumericStyle }}>
                                    {elevationLabel}
                                    {DETAIL_SEPARATOR}
                                    {formatDuration(pass.durationMs)}
                                    {DETAIL_SEPARATOR}
                                    <span title={formatAzimuthDegrees(pass)}>{compassTrack}</span>
                                </span>
                            ) : (
                                <>
                                    <span style={{ ...passesMutedTextStyle, ...passesNumericStyle }}>
                                        {formatDuration(pass.durationMs)}
                                    </span>
                                    <span
                                        style={{
                                            ...passesNumericStyle,
                                            fontSize: `${TOOL_HUD.MUTED_SIZE_PX}px`,
                                            color: HUD_COLORS.TEXT,
                                            textAlign: 'right',
                                        }}
                                    >
                                        {elevationLabel}
                                    </span>
                                    <span
                                        style={{ ...passesMutedTextStyle, textAlign: 'right' }}
                                        title={formatAzimuthDegrees(pass)}
                                    >
                                        {compassTrack}
                                    </span>
                                </>
                            )}

                            <span
                                style={{
                                    ...barStyle,
                                    gridColumn: isCompact ? undefined : '1 / -1',
                                    marginTop: 2,
                                }}
                            >
                                <span
                                    style={{
                                        ...passesElevationBarFillStyle(
                                            elevationBarFraction(pass.maxElevationDeg),
                                        ),
                                        display: 'block',
                                    }}
                                />
                            </span>
                        </div>
                    </React.Fragment>
                );
            })}
        </div>
    );
};

export default PassesList;
