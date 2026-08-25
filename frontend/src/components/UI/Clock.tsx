import React from 'react';
import { ChevronsLeft, ChevronsRight, Pause, Play, RotateCcw } from 'lucide-react';
import {
    HUD_CLOCK,
    HUD_COLORS,
    HUD_FONT,
    HUD_STACK,
    TOOLBAR,
    hudStripStyle,
} from '../Map/ThreeScene/ui/toolbarStyles';
import { formatSceneClockRate } from '../Map/ThreeScene/hooks/useSceneClock';

const HUD_FOCUSABLE_CLASS = 'hud-focusable';
const SLOWER_TITLE = 'Slower';
const FASTER_TITLE = 'Faster';
const PAUSE_TITLE = 'Pause';
const PLAY_TITLE = 'Play';
const NOW_TITLE = 'Jump to now';

interface ClockProps {
    time: Date;
    rate: number;
    paused: boolean;
    onTogglePause: () => void;
    onSlower: () => void;
    onFaster: () => void;
    onJumpToNow: () => void;
    canSlowDown: boolean;
    canSpeedUp: boolean;
}

const formatUtcTime = (date: Date): string =>
    `${date.toISOString().split('T')[1].split('.')[0]} UTC`;

const clockButtonStyle = (disabled: boolean): React.CSSProperties => ({
    width: `${HUD_CLOCK.BUTTON_SIZE_PX}px`,
    height: `${HUD_CLOCK.BUTTON_SIZE_PX}px`,
    padding: 0,
    border: 'none',
    borderRadius: `${TOOLBAR.BORDER_RADIUS}px`,
    background: 'transparent',
    color: disabled ? HUD_COLORS.TEXT_DIM : HUD_COLORS.TEXT,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: disabled ? 'default' : 'pointer',
    flexShrink: 0,
    outline: 'none',
    opacity: disabled ? HUD_FONT.MUTED_OPACITY : 1,
});

const ClockButton = ({
    title,
    disabled,
    onClick,
    children,
}: {
    title: string;
    disabled?: boolean;
    onClick: () => void;
    children: React.ReactNode;
}) => (
    <button
        type="button"
        className={HUD_FOCUSABLE_CLASS}
        title={title}
        aria-label={title}
        disabled={disabled}
        onClick={onClick}
        style={clockButtonStyle(Boolean(disabled))}
    >
        {children}
    </button>
);

const Clock: React.FC<ClockProps> = ({
    time,
    rate,
    paused,
    onTogglePause,
    onSlower,
    onFaster,
    onJumpToNow,
    canSlowDown,
    canSpeedUp,
}) => {
    const wallSkewMs = Math.abs(time.getTime() - Date.now());
    const isAltered = paused || rate !== 1 || wallSkewMs > HUD_CLOCK.WALL_SKEW_MS;
    const playPauseTitle = paused ? PLAY_TITLE : PAUSE_TITLE;

    return (
        <div
            title={time.toUTCString()}
            style={{
                ...hudStripStyle(true),
                position: 'absolute',
                bottom: `${TOOLBAR.BOTTOM_OFFSET}px`,
                right: `${TOOLBAR.LEFT_OFFSET}px`,
                padding: `${HUD_CLOCK.PADDING_Y_PX}px ${HUD_CLOCK.PADDING_X_PX}px`,
                gap: `${HUD_CLOCK.CONTROL_GAP_PX}px`,
                color: isAltered ? HUD_COLORS.ACCENT : HUD_COLORS.ACCENT,
                fontFamily: HUD_FONT.NUMERIC,
                fontSize: `${HUD_CLOCK.TIME_SIZE_PX}px`,
                fontVariantNumeric: 'tabular-nums',
                fontWeight: 600,
                zIndex: HUD_STACK.CLOCK_Z_INDEX,
                pointerEvents: 'auto',
                userSelect: 'none',
                whiteSpace: 'nowrap',
            }}
        >
            <ClockButton title={SLOWER_TITLE} disabled={!canSlowDown} onClick={onSlower}>
                <ChevronsLeft size={HUD_CLOCK.ICON_SIZE_PX} aria-hidden />
            </ClockButton>
            <ClockButton title={playPauseTitle} onClick={onTogglePause}>
                {paused
                    ? <Play size={HUD_CLOCK.ICON_SIZE_PX} aria-hidden />
                    : <Pause size={HUD_CLOCK.ICON_SIZE_PX} aria-hidden />}
            </ClockButton>
            <ClockButton title={FASTER_TITLE} disabled={!canSpeedUp} onClick={onFaster}>
                <ChevronsRight size={HUD_CLOCK.ICON_SIZE_PX} aria-hidden />
            </ClockButton>
            <ClockButton title={NOW_TITLE} onClick={onJumpToNow}>
                <RotateCcw size={HUD_CLOCK.ICON_SIZE_PX} aria-hidden />
            </ClockButton>
            <span>{formatUtcTime(time)}</span>
            {isAltered && (
                <span
                    style={{
                        minWidth: `${HUD_CLOCK.RATE_MIN_WIDTH_PX}px`,
                        fontSize: `${HUD_CLOCK.RATE_SIZE_PX}px`,
                        fontWeight: 500,
                        color: HUD_COLORS.ACCENT,
                        opacity: HUD_FONT.MUTED_OPACITY,
                    }}
                >
                    {paused ? 'Paused' : formatSceneClockRate(rate)}
                </span>
            )}
        </div>
    );
};

export default Clock;
