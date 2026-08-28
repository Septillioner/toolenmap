import React, { useEffect, useState } from 'react';
import { Pause } from 'lucide-react';
import { CONFIG } from '../../config';
import {
    DROPUP,
    HUD_CHIP,
    HUD_CLOCK,
    HUD_COLORS,
    HUD_FONT,
    HUD_STACK,
    TOOLBAR,
    dropupButtonStyle,
    hudClockBottomCss,
    hudClockLeftCss,
    hudClockMaxWidthCss,
    hudStripStyle,
} from '../Map/ThreeScene/ui/toolbarStyles';
import {
    SCENE_CLOCK_PAUSE_RATE,
    formatSceneClockRate,
    type SceneClockRate,
} from '../Map/ThreeScene/hooks/useSceneClock';

const HUD_FOCUSABLE_CLASS = 'hud-focusable';
const SPEED_TITLE = 'Simulation speed';
const LIVE_TITLE = 'Snap back to the wall clock at 1x';
const LIVE_LABEL = 'LIVE';
const PAUSE_LABEL = 'Pause';
const SIMULATION_LABEL = 'SIMULATION';
const PRESET_RATES = CONFIG.SCENE_CLOCK.RATES;
const LIVE_RATE = CONFIG.SCENE_CLOCK.LIVE_RATE;

interface ClockProps {
    isCompact: boolean;
    time: Date;
    rate: SceneClockRate;
    paused: boolean;
    liveTracking: boolean;
    onSelectPreset: (preset: SceneClockRate) => void;
    onGoLive: () => void;
    coordinateLabel?: string | null;
}

const formatUtcTime = (date: Date): string =>
    `${date.toISOString().split('T')[1].split('.')[0]} UTC`;

const clockPillStyle = (highlighted: boolean): React.CSSProperties => ({
    height: `${HUD_CLOCK.BUTTON_SIZE_PX}px`,
    minWidth: `${HUD_CLOCK.RATE_MIN_WIDTH_PX}px`,
    padding: `0 ${DROPUP.BUTTON_PADDING_X_PX}px`,
    border: `1px solid ${highlighted ? HUD_COLORS.ACCENT : HUD_COLORS.BORDER_MUTED}`,
    borderRadius: `${TOOLBAR.BORDER_RADIUS}px`,
    background: highlighted ? HUD_COLORS.ACCENT_FILL : 'transparent',
    color: highlighted ? HUD_COLORS.ACCENT : HUD_COLORS.TEXT_MUTED,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: `${DROPUP.BUTTON_GAP_PX}px`,
    cursor: 'pointer',
    flexShrink: 0,
    outline: 'none',
    boxSizing: 'border-box',
    fontFamily: HUD_FONT.NUMERIC,
    fontSize: `${HUD_CLOCK.RATE_SIZE_PX}px`,
    fontWeight: 600,
    whiteSpace: 'nowrap',
});

const presetLabel = (preset: SceneClockRate): React.ReactNode =>
    preset === SCENE_CLOCK_PAUSE_RATE
        ? (
            <>
                <Pause size={HUD_CLOCK.ICON_SIZE_PX} aria-hidden />
                {PAUSE_LABEL}
            </>
        )
        : formatSceneClockRate(preset);

interface ClockSpeedMenuProps {
    isCompact: boolean;
    activePreset: SceneClockRate;
    onSelectPreset: (preset: SceneClockRate) => void;
    onClose: () => void;
}

const ClockSpeedMenu: React.FC<ClockSpeedMenuProps> = ({
    isCompact,
    activePreset,
    onSelectPreset,
    onClose,
}) => (
    <div
        role="group"
        aria-label={SPEED_TITLE}
        style={{
            ...hudStripStyle(true, true),
            position: 'absolute',
            right: 0,
            bottom: `calc(100% + ${DROPUP.OFFSET_PX}px)`,
            padding: `${DROPUP.PADDING_PX}px`,
            gap: `${DROPUP.GAP_PX}px`,
            zIndex: HUD_STACK.DROPUP_Z_INDEX,
            flexWrap: 'wrap',
            maxWidth: hudClockMaxWidthCss(isCompact),
        }}
    >
            {PRESET_RATES.map((preset) => (
                <button
                    key={preset}
                    type="button"
                    className={HUD_FOCUSABLE_CLASS}
                    aria-pressed={activePreset === preset}
                    title={preset === SCENE_CLOCK_PAUSE_RATE
                        ? PAUSE_LABEL
                        : `${formatSceneClockRate(preset)} simulation speed`}
                    onClick={() => {
                        onSelectPreset(preset);
                        onClose();
                    }}
                    style={{
                        ...dropupButtonStyle(activePreset === preset),
                        fontFamily: HUD_FONT.NUMERIC,
                        fontVariantNumeric: 'tabular-nums',
                    }}
                >
                    {presetLabel(preset)}
                </button>
            ))}
    </div>
);

const Clock: React.FC<ClockProps> = ({
    isCompact,
    time,
    rate,
    paused,
    liveTracking,
    onSelectPreset,
    onGoLive,
    coordinateLabel,
}) => {
    const [isSpeedOpen, setIsSpeedOpen] = useState(false);
    const isLive = liveTracking && !paused && rate === LIVE_RATE;
    const activePreset: SceneClockRate = paused ? SCENE_CLOCK_PAUSE_RATE : rate;
    const speedIndicator = paused
        ? <Pause size={HUD_CLOCK.ICON_SIZE_PX} aria-hidden />
        : formatSceneClockRate(rate);
    const clockBottomCss = hudClockBottomCss(isCompact);

    useEffect(() => {
        if (!isSpeedOpen) {
            return;
        }
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setIsSpeedOpen(false);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isSpeedOpen]);

    return (
        <div
            style={{
                position: 'absolute',
                bottom: clockBottomCss,
                left: hudClockLeftCss(isCompact),
                zIndex: HUD_STACK.CLOCK_Z_INDEX,
                pointerEvents: 'auto',
                touchAction: 'manipulation',
                userSelect: 'none',
                maxWidth: hudClockMaxWidthCss(isCompact),
            }}
        >
            {isSpeedOpen && (
                <ClockSpeedMenu
                    isCompact={isCompact}
                    activePreset={activePreset}
                    onSelectPreset={onSelectPreset}
                    onClose={() => setIsSpeedOpen(false)}
                />
            )}
            <div
                title={time.toUTCString()}
                style={{
                    ...hudStripStyle(true, isCompact),
                    padding: `${HUD_CLOCK.PADDING_Y_PX}px ${HUD_CLOCK.PADDING_X_PX}px`,
                    gap: `${HUD_CLOCK.CONTROL_GAP_PX}px`,
                    color: HUD_COLORS.ACCENT,
                    fontFamily: HUD_FONT.NUMERIC,
                    fontSize: `${HUD_CLOCK.TIME_SIZE_PX}px`,
                    fontVariantNumeric: 'tabular-nums',
                    fontWeight: 600,
                    maxWidth: '100%',
                }}
            >
                <button
                    type="button"
                    className={HUD_FOCUSABLE_CLASS}
                    title={SPEED_TITLE}
                    aria-label={SPEED_TITLE}
                    aria-haspopup="true"
                    aria-expanded={isSpeedOpen}
                    onClick={() => setIsSpeedOpen((open) => !open)}
                    style={clockPillStyle(isSpeedOpen || !isLive)}
                >
                    {speedIndicator}
                </button>
                <button
                    type="button"
                    className={HUD_FOCUSABLE_CLASS}
                    title={LIVE_TITLE}
                    aria-label={LIVE_TITLE}
                    aria-pressed={isLive}
                    onClick={onGoLive}
                    style={clockPillStyle(isLive)}
                >
                    {LIVE_LABEL}
                </button>
                <span>{formatUtcTime(time)}</span>
                {coordinateLabel && (
                    <span
                        style={{
                            color: HUD_COLORS.TEXT,
                            fontSize: `${HUD_CHIP.FONT_SIZE_PX}px`,
                            fontWeight: 500,
                        }}
                    >
                        {coordinateLabel}
                    </span>
                )}
                {!isLive && (
                    <span
                        style={{
                            fontSize: `${HUD_FONT.SMALL_SIZE_PX}px`,
                            fontWeight: 500,
                            letterSpacing: `${HUD_CLOCK.SIMULATION_LETTER_SPACING_PX}px`,
                            color: HUD_COLORS.ERROR,
                            opacity: HUD_FONT.MUTED_OPACITY,
                        }}
                    >
                        {SIMULATION_LABEL}
                    </span>
                )}
            </div>
        </div>
    );
};

export default Clock;
