import React from 'react';
import type { SatellitePass } from '../../../../utils/satellitePasses';
import {
    ELEVATION_DECIMALS,
    compassPoint,
    elevationBarFraction,
    formatCountdown,
    formatDayHeading,
    formatDegrees,
    formatDurationLong,
    formatLocalTime,
    formatUtcTime,
} from './passesFormat';
import {
    PASSES_LAYOUT,
    passesBadgeStyle,
    passesCardStyle,
    passesElevationBarFillStyle,
    passesElevationBarTrackStyle,
    passesLabelStyle,
    passesMutedTextStyle,
    passesNumericStyle,
} from './passesPanelStyles';
import { HUD_COLORS, HUD_FONT } from './toolbarStyles';

const PASSING_NOW_BADGE = 'Passing now';
const RISES_IN_PREFIX = 'Rises in';
const SETS_IN_PREFIX = 'Sets in';
const RISES_LABEL = 'Rises';
const PEAK_LABEL = 'Peak';
const SETS_LABEL = 'Sets';
const RISES_TITLE = 'AOS - acquisition of signal';
const PEAK_TITLE = 'TCA - closest approach, maximum elevation';
const SETS_TITLE = 'LOS - loss of signal';
const MAX_HEIGHT_LABEL = 'Max height';
const HORIZON_LABEL = 'above the horizon';

interface PassesHeroCardProps {
    pass: SatellitePass;
    nowMs: number;
}

const legStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
    minWidth: 0,
};

const legTimeStyle: React.CSSProperties = {
    ...passesNumericStyle,
    fontSize: `${PASSES_LAYOUT.LEG_TIME_SIZE_PX}px`,
    color: HUD_COLORS.TEXT,
};

interface PassLegProps {
    label: string;
    title: string;
    atMs: number;
    azimuthDeg: number;
}

const PassLeg: React.FC<PassLegProps> = ({ label, title, atMs, azimuthDeg }) => (
    <div style={legStyle}>
        <span style={passesLabelStyle} title={title}>{label}</span>
        <span style={legTimeStyle}>{formatLocalTime(atMs)}</span>
        <span
            style={{ ...passesMutedTextStyle, color: HUD_COLORS.TEXT }}
            title={formatDegrees(azimuthDeg, ELEVATION_DECIMALS)}
        >
            {compassPoint(azimuthDeg)}
        </span>
        <span style={{ ...passesMutedTextStyle, ...passesNumericStyle, color: HUD_COLORS.TEXT_DIM }}>
            {formatUtcTime(atMs)}
        </span>
    </div>
);

/**
 * The one answer the tool exists for: when to walk outside and where to look.
 * Always the chronologically next pass, regardless of how the list is sorted.
 */
const PassesHeroCard: React.FC<PassesHeroCardProps> = ({ pass, nowMs }) => {
    const countdownMs = pass.isInProgress ? pass.losMs - nowMs : pass.aosMs - nowMs;
    const countdownPrefix = pass.isInProgress ? SETS_IN_PREFIX : RISES_IN_PREFIX;
    const elevationFraction = elevationBarFraction(pass.maxElevationDeg);

    return (
        <section style={passesCardStyle(pass.isInProgress)}>
            <header
                style={{
                    display: 'flex',
                    alignItems: 'baseline',
                    gap: `${PASSES_LAYOUT.ROW_GAP_PX}px`,
                    flexWrap: 'wrap',
                }}
            >
                {pass.isInProgress && <span style={passesBadgeStyle}>{PASSING_NOW_BADGE}</span>}
                <span style={passesLabelStyle}>{countdownPrefix}</span>
                <span
                    style={{
                        ...passesNumericStyle,
                        fontSize: `${PASSES_LAYOUT.COUNTDOWN_SIZE_PX}px`,
                        color: HUD_COLORS.ACCENT,
                    }}
                >
                    {formatCountdown(countdownMs)}
                </span>
                <span style={{ ...passesMutedTextStyle, marginLeft: 'auto' }}>
                    {formatDayHeading(pass.aosMs, nowMs)}
                </span>
            </header>

            <div
                style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                    gap: `${PASSES_LAYOUT.ROW_GAP_PX}px`,
                }}
            >
                <PassLeg
                    label={RISES_LABEL}
                    title={RISES_TITLE}
                    atMs={pass.aosMs}
                    azimuthDeg={pass.aosAzimuthDeg}
                />
                <PassLeg
                    label={PEAK_LABEL}
                    title={PEAK_TITLE}
                    atMs={pass.tcaMs}
                    azimuthDeg={pass.tcaAzimuthDeg}
                />
                <PassLeg
                    label={SETS_LABEL}
                    title={SETS_TITLE}
                    atMs={pass.losMs}
                    azimuthDeg={pass.losAzimuthDeg}
                />
            </div>

            <div
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: `${PASSES_LAYOUT.CARD_GAP_PX}px`,
                }}
            >
                <span style={passesLabelStyle}>{MAX_HEIGHT_LABEL}</span>
                <span
                    style={{
                        ...passesNumericStyle,
                        fontSize: `${PASSES_LAYOUT.HEADLINE_SIZE_PX}px`,
                        color: HUD_COLORS.TEXT,
                    }}
                >
                    {formatDegrees(pass.maxElevationDeg, ELEVATION_DECIMALS)}
                </span>
                <span
                    style={{
                        ...passesElevationBarTrackStyle(PASSES_LAYOUT.BAR_HEIGHT_PX),
                        flex: 1,
                    }}
                    title={HORIZON_LABEL}
                >
                    <span style={{ ...passesElevationBarFillStyle(elevationFraction), display: 'block' }} />
                </span>
                <span
                    style={{
                        ...passesMutedTextStyle,
                        ...passesNumericStyle,
                        fontSize: `${HUD_FONT.NAME_SIZE_PX}px`,
                    }}
                >
                    {formatDurationLong(pass.durationMs)}
                </span>
            </div>
        </section>
    );
};

export default PassesHeroCard;
