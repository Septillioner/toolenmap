import React from 'react';
import {
    HUD_CLOCK,
    HUD_COLORS,
    HUD_FONT,
    HUD_STACK,
    TOOLBAR,
    hudStripStyle,
} from '../Map/ThreeScene/ui/toolbarStyles';

interface ClockProps {
    time: Date;
}

const formatUtcTime = (date: Date): string =>
    `${date.toISOString().split('T')[1].split('.')[0]} UTC`;

const Clock: React.FC<ClockProps> = ({ time }) => (
    <div
        title={time.toUTCString()}
        style={{
            ...hudStripStyle(true),
            position: 'absolute',
            bottom: `${TOOLBAR.BOTTOM_OFFSET}px`,
            right: `${TOOLBAR.LEFT_OFFSET}px`,
            padding: `${HUD_CLOCK.PADDING_Y_PX}px ${HUD_CLOCK.PADDING_X_PX}px`,
            color: HUD_COLORS.ACCENT,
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
        {formatUtcTime(time)}
    </div>
);

export default Clock;
