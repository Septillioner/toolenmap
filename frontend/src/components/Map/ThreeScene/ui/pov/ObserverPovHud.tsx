import { CONFIG } from '../../../../../config';
import {
    PovPassPhase,
    type PovObserverHudSnapshot,
} from '../../hooks/usePovHud';
import { HUD_COLORS, HUD_FONT } from '../toolbarStyles';
import {
    compassPointLabel,
    formatAzimuth,
    formatCoarseCountdown,
    formatCountdown,
    formatDegrees,
    formatRangeKm,
    shortestDegreeDelta,
    wrapDegrees,
} from './povHudFormat';
import {
    POV_HUD_LAYER_STYLE,
    povHudCenterBlockStyle,
    povHudElevationScaleStyle,
    povHudLabelStyle,
    povHudNumericStyle,
    povHudPanelStyle,
    povHudRowStyle,
    povHudStackStyle,
    povHudStatusChipStyle,
    povHudStatusRowStyle,
    povHudTickStyle,
    povHudTopBandStyle,
} from './povHudStyles';

const SEPARATOR = '\u00b7';
const APPROACHING_GLYPH = '\u25b2';
const RECEDING_GLYPH = '\u25bc';
const CARDINAL_TICK_HEIGHT_PX = 10;
const MINOR_TICK_HEIGHT_PX = 6;
const HEADING_MARKER_HEIGHT_PX = 14;
const ELEVATION_TICK_WIDTH_PX = 8;
const ELEVATION_MARKER_WIDTH_PX = 16;
const ELEVATION_MARKER_HEIGHT_PX = 2;
const PERCENT = 100;
const AZIMUTH_LABEL_WIDTH = 3;
const AZIMUTH_LABEL_PAD = '0';

interface CompassTick {
    azimuthDeg: number;
    offsetFraction: number;
    label: string;
    isCardinal: boolean;
}

interface ElevationTick {
    elevationDeg: number;
    offsetFraction: number;
}

const buildCompassTicks = (lookAzimuthDeg: number): CompassTick[] => {
    const { COMPASS_SPAN_DEG, COMPASS_TICK_STEP_DEG } = CONFIG.POV_HUD;
    const halfSpanDeg = COMPASS_SPAN_DEG / 2;
    const firstTickDeg = Math.ceil((lookAzimuthDeg - halfSpanDeg) / COMPASS_TICK_STEP_DEG)
        * COMPASS_TICK_STEP_DEG;
    const ticks: CompassTick[] = [];
    for (
        let azimuthDeg = firstTickDeg;
        azimuthDeg <= lookAzimuthDeg + halfSpanDeg;
        azimuthDeg += COMPASS_TICK_STEP_DEG
    ) {
        const cardinal = compassPointLabel(azimuthDeg);
        ticks.push({
            azimuthDeg,
            offsetFraction:
                (shortestDegreeDelta(lookAzimuthDeg, azimuthDeg) + halfSpanDeg) / COMPASS_SPAN_DEG,
            label: cardinal
                ?? `${String(Math.round(wrapDegrees(azimuthDeg))).padStart(AZIMUTH_LABEL_WIDTH, AZIMUTH_LABEL_PAD)}\u00b0`,
            isCardinal: cardinal !== null,
        });
    }
    return ticks;
};

const buildElevationTicks = (): ElevationTick[] => {
    const { ELEVATION_MIN_DEG, ELEVATION_MAX_DEG, ELEVATION_TICK_STEP_DEG } = CONFIG.POV_HUD;
    const spanDeg = ELEVATION_MAX_DEG - ELEVATION_MIN_DEG;
    const ticks: ElevationTick[] = [];
    for (
        let elevationDeg = ELEVATION_MIN_DEG;
        elevationDeg <= ELEVATION_MAX_DEG;
        elevationDeg += ELEVATION_TICK_STEP_DEG
    ) {
        ticks.push({
            elevationDeg,
            offsetFraction: (elevationDeg - ELEVATION_MIN_DEG) / spanDeg,
        });
    }
    return ticks;
};

const elevationMarkerFraction = (elevationDeg: number): number => {
    const { ELEVATION_MIN_DEG, ELEVATION_MAX_DEG } = CONFIG.POV_HUD;
    const clamped = Math.min(Math.max(elevationDeg, ELEVATION_MIN_DEG), ELEVATION_MAX_DEG);
    return (clamped - ELEVATION_MIN_DEG) / (ELEVATION_MAX_DEG - ELEVATION_MIN_DEG);
};

const rangeTrendGlyph = (rangeRateKmS: number | null): string | null => {
    if (rangeRateKmS == null) {
        return null;
    }
    return rangeRateKmS < 0 ? APPROACHING_GLYPH : RECEDING_GLYPH;
};

const passLine = (pass: PovObserverHudSnapshot['pass']): string | null => {
    if (!pass) {
        return null;
    }
    if (pass.phase === PovPassPhase.InProgress) {
        return `LOS in ${formatCountdown(pass.countdownMs)}`;
    }
    return `AOS in ${formatCoarseCountdown(pass.countdownMs)}`;
};

interface ObserverPovHudProps {
    snapshot: PovObserverHudSnapshot;
    isCompact: boolean;
    isGyroEnabled: boolean;
    isLockEngaged: boolean;
    isCameraEnabled: boolean;
    isLive: boolean;
}

/**
 * Observer-sky first-person HUD: compass band, elevation ladder, target look
 * angles and the upcoming pass for the selected satellite. Satellite-hosted POV
 * uses `SatellitePovHud` instead — the two serve different purposes.
 */
const ObserverPovHud = ({
    snapshot,
    isCompact,
    isGyroEnabled,
    isLockEngaged,
    isCameraEnabled,
    isLive,
}: ObserverPovHudProps) => {
    const compassTicks = buildCompassTicks(snapshot.lookAzimuthDeg);
    const elevationTicks = buildElevationTicks();
    const trendGlyph = rangeTrendGlyph(snapshot.rangeRateKmS);
    const pass = passLine(snapshot.pass);

    return (
        <div aria-hidden="true" style={POV_HUD_LAYER_STYLE}>
            <div style={povHudTopBandStyle(CONFIG.POV_HUD.COMPASS_MAX_WIDTH_PX)}>
                {compassTicks.map((tick) => (
                    <div
                        key={tick.azimuthDeg}
                        style={{
                            position: 'absolute',
                            top: 0,
                            left: `${tick.offsetFraction * PERCENT}%`,
                            transform: 'translateX(-50%)',
                            ...povHudStackStyle('center'),
                        }}
                    >
                        <div
                            style={povHudTickStyle(
                                tick.isCardinal ? CARDINAL_TICK_HEIGHT_PX : MINOR_TICK_HEIGHT_PX,
                                tick.isCardinal,
                            )}
                        />
                        <span
                            style={{
                                ...povHudNumericStyle(HUD_FONT.SMALL_SIZE_PX),
                                color: tick.isCardinal ? HUD_COLORS.TEXT : HUD_COLORS.TEXT_DIM,
                            }}
                        >
                            {tick.label}
                        </span>
                    </div>
                ))}
                <div
                    style={{
                        position: 'absolute',
                        top: 0,
                        left: '50%',
                        transform: 'translateX(-50%)',
                        width: '1px',
                        height: `${HEADING_MARKER_HEIGHT_PX}px`,
                        background: HUD_COLORS.ACCENT,
                    }}
                />
            </div>

            {!isCompact && (
                <div style={povHudElevationScaleStyle()}>
                    {elevationTicks.map((tick) => (
                        <div
                            key={tick.elevationDeg}
                            style={{
                                position: 'absolute',
                                right: 0,
                                bottom: `${tick.offsetFraction * PERCENT}%`,
                                transform: 'translateY(50%)',
                                ...povHudRowStyle(),
                                justifyContent: 'flex-end',
                            }}
                        >
                            <span
                                style={{
                                    ...povHudNumericStyle(HUD_FONT.SMALL_SIZE_PX),
                                    color: HUD_COLORS.TEXT_DIM,
                                }}
                            >
                                {formatDegrees(tick.elevationDeg)}
                            </span>
                            <div
                                style={{
                                    width: `${ELEVATION_TICK_WIDTH_PX}px`,
                                    height: '1px',
                                    background: HUD_COLORS.TEXT_DIM,
                                }}
                            />
                        </div>
                    ))}
                    <div
                        style={{
                            position: 'absolute',
                            right: 0,
                            bottom: `${elevationMarkerFraction(snapshot.lookElevationDeg) * PERCENT}%`,
                            transform: 'translateY(50%)',
                            width: `${ELEVATION_MARKER_WIDTH_PX}px`,
                            height: `${ELEVATION_MARKER_HEIGHT_PX}px`,
                            background: HUD_COLORS.ACCENT,
                        }}
                    />
                </div>
            )}

            {snapshot.targetName && (
                <div
                    style={{
                        ...povHudCenterBlockStyle(-CONFIG.POV_HUD.TARGET_BLOCK_OFFSET_PX),
                        transform: 'translate(-50%, -100%)',
                    }}
                >
                    <div style={{ ...povHudPanelStyle(), ...povHudStackStyle('center') }}>
                        <span style={povHudNumericStyle(HUD_FONT.NAME_SIZE_PX)}>
                            {snapshot.targetName}
                        </span>
                        <span
                            style={{
                                ...povHudNumericStyle(HUD_FONT.TITLE_SIZE_PX),
                                color: HUD_COLORS.TEXT_MUTED,
                            }}
                        >
                            {`Az ${formatAzimuth(snapshot.azimuthDeg)} ${SEPARATOR} El ${formatDegrees(snapshot.elevationDeg)}`}
                        </span>
                    </div>
                </div>
            )}

            {/* Range and pass windows are satellite-only; sky objects report
                nothing here and the block collapses instead of showing blanks. */}
            {snapshot.targetName && snapshot.rangeKm != null && (
                <div style={povHudCenterBlockStyle(CONFIG.POV_HUD.TARGET_BLOCK_OFFSET_PX)}>
                    <div style={{ ...povHudPanelStyle(), ...povHudStackStyle('center') }}>
                        <span style={povHudNumericStyle(HUD_FONT.BODY_SIZE_PX)}>
                            {trendGlyph
                                ? `${formatRangeKm(snapshot.rangeKm)} ${trendGlyph}`
                                : formatRangeKm(snapshot.rangeKm)}
                        </span>
                        {pass && (
                            <span
                                style={{
                                    ...povHudNumericStyle(HUD_FONT.TITLE_SIZE_PX),
                                    color: HUD_COLORS.ACCENT,
                                }}
                            >
                                {pass}
                            </span>
                        )}
                        {snapshot.pass && (
                            <span
                                style={{
                                    ...povHudNumericStyle(HUD_FONT.SMALL_SIZE_PX),
                                    color: HUD_COLORS.TEXT_DIM,
                                }}
                            >
                                {`Max el ${formatDegrees(snapshot.pass.maxElevationDeg)}`}
                            </span>
                        )}
                    </div>
                </div>
            )}

            <div style={povHudStatusRowStyle()}>
                <span style={povHudStatusChipStyle(isGyroEnabled)}>GYRO</span>
                <span style={{ ...povHudLabelStyle(), opacity: HUD_FONT.MUTED_OPACITY }}>
                    {SEPARATOR}
                </span>
                <span style={povHudStatusChipStyle(isLockEngaged)}>LOCK</span>
                <span style={{ ...povHudLabelStyle(), opacity: HUD_FONT.MUTED_OPACITY }}>
                    {SEPARATOR}
                </span>
                <span style={povHudStatusChipStyle(isCameraEnabled)}>CAMERA</span>
                <span style={{ ...povHudLabelStyle(), opacity: HUD_FONT.MUTED_OPACITY }}>
                    {SEPARATOR}
                </span>
                <span
                    style={{
                        ...povHudStatusChipStyle(isLive),
                        color: isLive ? HUD_COLORS.ACCENT : HUD_COLORS.ERROR,
                        opacity: 1,
                    }}
                >
                    {isLive ? 'LIVE' : 'SIMULATION'}
                </span>
            </div>
        </div>
    );
};

export default ObserverPovHud;
