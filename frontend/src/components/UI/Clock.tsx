import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Pause } from 'lucide-react';
import { CONFIG } from '../../config';
import {
    DROPUP,
    HUD_CLOCK,
    HUD_CLOCK_BLOCK_SIZE_VAR,
    HUD_CLOCK_INLINE_SIZE_VAR,
    HUD_CLOCK_STACK_BOTTOM_VAR,
    HUD_COLORS,
    HUD_FONT,
    HUD_STACK,
    TOOLBAR,
    dropupButtonStyle,
    hudClockBottomCss,
    hudClockStackBottomValue,
    hudOffsetRightCss,
    hudStripStyle,
} from '../Map/ThreeScene/ui/toolbarStyles';
import { useViewportClamp } from '../Map/ThreeScene/ui/useViewportClamp';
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
    hudRootRef: React.RefObject<HTMLElement | null>;
    isCompact: boolean;
    time: Date;
    rate: SceneClockRate;
    paused: boolean;
    onSelectPreset: (preset: SceneClockRate) => void;
    onGoLive: () => void;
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
    activePreset: SceneClockRate;
    onSelectPreset: (preset: SceneClockRate) => void;
    onClose: () => void;
}

const ClockSpeedMenu: React.FC<ClockSpeedMenuProps> = ({
    activePreset,
    onSelectPreset,
    onClose,
}) => {
    const { clampRef, clampStyle } = useViewportClamp();

    return (
        <div
            ref={clampRef}
            role="group"
            aria-label={SPEED_TITLE}
            style={{
                ...hudStripStyle(true, true),
                ...clampStyle,
                position: 'absolute',
                right: 0,
                bottom: `calc(100% + ${DROPUP.OFFSET_PX}px)`,
                padding: `${DROPUP.PADDING_PX}px`,
                gap: `${DROPUP.GAP_PX}px`,
                zIndex: HUD_STACK.DROPUP_Z_INDEX,
                flexWrap: 'wrap',
                maxWidth: `calc(100vw - ${TOOLBAR.LEFT_OFFSET * 2}px)`,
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
};

const Clock: React.FC<ClockProps> = ({
    hudRootRef,
    isCompact,
    time,
    rate,
    paused,
    onSelectPreset,
    onGoLive,
}) => {
    const [isSpeedOpen, setIsSpeedOpen] = useState(false);
    const stripRef = useRef<HTMLDivElement>(null);

    const wallSkewMs = Math.abs(time.getTime() - Date.now());
    const isLive = !paused && rate === LIVE_RATE && wallSkewMs <= HUD_CLOCK.LIVE_SKEW_MS;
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

    useLayoutEffect(() => {
        const root = hudRootRef.current;
        if (!root) {
            return;
        }
        root.style.setProperty(HUD_CLOCK_STACK_BOTTOM_VAR, hudClockStackBottomValue(isCompact));
        return () => {
            root.style.removeProperty(HUD_CLOCK_STACK_BOTTOM_VAR);
        };
    }, [hudRootRef, isCompact]);

    useLayoutEffect(() => {
        const strip = stripRef.current;
        const root = hudRootRef.current;
        if (!strip || !root) {
            return;
        }
        const syncSize = () => {
            root.style.setProperty(HUD_CLOCK_INLINE_SIZE_VAR, `${strip.offsetWidth}px`);
            root.style.setProperty(HUD_CLOCK_BLOCK_SIZE_VAR, `${strip.offsetHeight}px`);
        };
        syncSize();
        const observer = new ResizeObserver(syncSize);
        observer.observe(strip);
        return () => {
            observer.disconnect();
            root.style.removeProperty(HUD_CLOCK_INLINE_SIZE_VAR);
            root.style.removeProperty(HUD_CLOCK_BLOCK_SIZE_VAR);
        };
    }, [hudRootRef, isCompact, isLive, isSpeedOpen]);

    return (
        <div
            style={{
                position: 'absolute',
                bottom: clockBottomCss,
                right: hudOffsetRightCss(TOOLBAR.LEFT_OFFSET),
                zIndex: HUD_STACK.CLOCK_Z_INDEX,
                pointerEvents: 'auto',
                touchAction: 'manipulation',
                userSelect: 'none',
                maxWidth: `calc(100vw - ${TOOLBAR.LEFT_OFFSET * 2}px)`,
            }}
        >
            {isSpeedOpen && (
                <ClockSpeedMenu
                    activePreset={activePreset}
                    onSelectPreset={onSelectPreset}
                    onClose={() => setIsSpeedOpen(false)}
                />
            )}
            <div
                ref={stripRef}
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
