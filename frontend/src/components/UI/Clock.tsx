import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Pause } from 'lucide-react';
import { CONFIG } from '../../config';
import {
    DROPUP,
    HUD_CHIP,
    HUD_CLOCK,
    HUD_CLOCK_BLOCK_SIZE_VAR,
    HUD_COLORS,
    HUD_FONT,
    HUD_SEMANTIC,
    HUD_STACK,
    TOOLBAR,
    dropupButtonStyle,
    hudClockBottomCss,
    hudClockLeftCss,
    hudClockMaxWidthCss,
    hudNumericTextStyle,
    hudStripStyle,
} from '../Map/ThreeScene/ui/toolbarStyles';
import {
    SCENE_CLOCK_PAUSE_RATE,
    formatSceneClockRate,
    isSceneClockLive,
    type SceneClockRate,
} from '../Map/ThreeScene/hooks/useSceneClock';
import { useHudSizeVars } from '../Map/ThreeScene/hooks/useHudSizeVars';

const HUD_FOCUSABLE_CLASS = 'hud-focusable';
const SPEED_TITLE = 'Simulation speed';
const GO_LIVE_TITLE = 'Snap back to the wall clock at 1x';
const GO_LIVE_LABEL = 'Go live';
const LIVE_LABEL = 'LIVE';
const PAUSE_LABEL = 'Pause';
const PAUSED_LABEL = 'PAUSED';
const SIMULATION_LABEL = 'SIMULATION';
const SIMULATION_SEPARATOR = ' - ';
const UTC_SUFFIX = 'UTC';
const PRESET_RATES = CONFIG.SCENE_CLOCK.RATES;

interface ClockProps {
    hudRootRef: React.RefObject<HTMLElement | null>;
    isCompact: boolean;
    time: Date;
    rate: SceneClockRate;
    paused: boolean;
    liveTracking: boolean;
    onSelectPreset: (preset: SceneClockRate) => void;
    onGoLive: () => void;
    coordinateLabel?: string | null;
}

/** Live reads as a wall clock; simulated time also states the calendar day. */
const formatSceneTime = (date: Date, isLive: boolean): string => {
    const [datePart, timePart] = date.toISOString().split('T');
    const clockPart = timePart.split('.')[0];
    if (isLive) {
        return `${clockPart} ${UTC_SUFFIX}`;
    }
    const [hours, minutes] = clockPart.split(':');
    return `${datePart} ${hours}:${minutes} ${UTC_SUFFIX}`;
};

const formatClockStatus = (
    isLive: boolean,
    paused: boolean,
    rate: SceneClockRate,
): string => {
    if (isLive) {
        return LIVE_LABEL;
    }
    const detail = paused ? PAUSED_LABEL : formatSceneClockRate(rate);
    return `${SIMULATION_LABEL}${SIMULATION_SEPARATOR}${detail}`;
};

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
    isStacked: boolean;
    activePreset: SceneClockRate;
    onSelectPreset: (preset: SceneClockRate) => void;
    onClose: () => void;
}

const ClockSpeedMenu: React.FC<ClockSpeedMenuProps> = ({
    isStacked,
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
            left: 0,
            bottom: `calc(100% + ${DROPUP.OFFSET_PX}px)`,
            padding: `${DROPUP.PADDING_PX}px`,
            gap: `${DROPUP.GAP_PX}px`,
            zIndex: HUD_STACK.DROPUP_Z_INDEX,
            flexWrap: 'wrap',
            maxWidth: hudClockMaxWidthCss(isStacked),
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
                    ...hudNumericTextStyle(HUD_COLORS.TEXT),
                }}
            >
                {presetLabel(preset)}
            </button>
        ))}
    </div>
);

const Clock: React.FC<ClockProps> = ({
    hudRootRef,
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
    const clockRef = useRef<HTMLDivElement>(null);
    const sideBySideSlotRef = useRef<HTMLDivElement>(null);
    const [fitsBesideToolbar, setFitsBesideToolbar] = useState(true);
    const isStacked = isCompact || !fitsBesideToolbar;
    const isLive = isSceneClockLive(rate, paused, liveTracking);
    const activePreset: SceneClockRate = paused ? SCENE_CLOCK_PAUSE_RATE : rate;
    const speedIndicator = paused
        ? <Pause size={HUD_CLOCK.ICON_SIZE_PX} aria-hidden />
        : formatSceneClockRate(rate);

    // Only a stacked clock occupies the lane above the toolbar strip, so the
    // sheets and the tool HUD must clear it only then.
    useHudSizeVars(clockRef, hudRootRef, {
        blockSizeVar: isStacked ? HUD_CLOCK_BLOCK_SIZE_VAR : undefined,
    });

    useLayoutEffect(() => {
        const slot = sideBySideSlotRef.current;
        if (!slot) {
            return;
        }
        const syncFit = () => {
            setFitsBesideToolbar(slot.offsetWidth >= HUD_CLOCK.SIDE_BY_SIDE_MIN_WIDTH_PX);
        };
        syncFit();
        const observer = new ResizeObserver(syncFit);
        observer.observe(slot);
        return () => {
            observer.disconnect();
        };
    }, []);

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
        <>
            {/*
              * Zero-height stand-in for the side-by-side slot. Measuring it
              * keeps the fit decision on the published toolbar / dock sizes and
              * the safe-area insets instead of a second copy of that
              * arithmetic, and it keeps reporting the beside-toolbar width even
              * while the clock is stacked, so the two placements cannot
              * ping-pong.
              */}
            <div
                ref={sideBySideSlotRef}
                aria-hidden
                style={{
                    position: 'absolute',
                    bottom: hudClockBottomCss(false),
                    left: hudClockLeftCss(false),
                    width: hudClockMaxWidthCss(false),
                    height: 0,
                    visibility: 'hidden',
                    pointerEvents: 'none',
                }}
            />

            <div
                style={{
                    position: 'absolute',
                    bottom: hudClockBottomCss(isStacked),
                    left: hudClockLeftCss(isStacked),
                    zIndex: HUD_STACK.CLOCK_Z_INDEX,
                    pointerEvents: 'auto',
                    touchAction: 'manipulation',
                    userSelect: 'none',
                    maxWidth: hudClockMaxWidthCss(isStacked),
                }}
            >
                {isSpeedOpen && (
                    <ClockSpeedMenu
                        isStacked={isStacked}
                        activePreset={activePreset}
                        onSelectPreset={onSelectPreset}
                        onClose={() => setIsSpeedOpen(false)}
                    />
                )}
                <div
                    ref={clockRef}
                    title={time.toUTCString()}
                    style={{
                        ...hudStripStyle(true, isStacked),
                        padding: `${HUD_CLOCK.PADDING_Y_PX}px ${HUD_CLOCK.PADDING_X_PX}px`,
                        gap: `${HUD_CLOCK.CONTROL_GAP_PX}px`,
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

                    {!isLive && (
                        <button
                            type="button"
                            className={HUD_FOCUSABLE_CLASS}
                            title={GO_LIVE_TITLE}
                            aria-label={GO_LIVE_TITLE}
                            onClick={onGoLive}
                            style={clockPillStyle(false)}
                        >
                            {GO_LIVE_LABEL}
                        </button>
                    )}

                    <span
                        style={{
                            ...hudNumericTextStyle(HUD_COLORS.TEXT),
                            fontSize: `${HUD_CLOCK.TIME_PROMINENT_SIZE_PX}px`,
                            fontWeight: 600,
                            marginLeft: `${HUD_CLOCK.STATUS_GAP_PX}px`,
                        }}
                    >
                        {formatSceneTime(time, isLive)}
                    </span>

                    <span
                        style={{
                            marginLeft: `${HUD_CLOCK.STATUS_GAP_PX}px`,
                            fontFamily: HUD_FONT.FAMILY,
                            fontSize: `${HUD_CLOCK.STATUS_SIZE_PX}px`,
                            fontWeight: 700,
                            letterSpacing: `${HUD_CLOCK.SIMULATION_LETTER_SPACING_PX}px`,
                            color: isLive ? HUD_COLORS.ACCENT : HUD_SEMANTIC.WARNING,
                            whiteSpace: 'nowrap',
                        }}
                    >
                        {formatClockStatus(isLive, paused, rate)}
                    </span>

                    {coordinateLabel && (
                        <span
                            style={{
                                ...hudNumericTextStyle(HUD_COLORS.TEXT_MUTED),
                                marginLeft: `${HUD_CLOCK.STATUS_GAP_PX}px`,
                                fontSize: `${HUD_CHIP.FONT_SIZE_PX}px`,
                                fontWeight: 500,
                            }}
                        >
                            {coordinateLabel}
                        </span>
                    )}
                </div>
            </div>
        </>
    );
};

export default Clock;
