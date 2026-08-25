import React from 'react';
import {
    DROPUP,
    HUD_COLORS,
    HUD_STACK,
    TOOLBAR,
    TOOL_HUD,
    hudAboveStripBottomPx,
    hudStripStyle,
    toolHudMaxHeightPx,
} from '../ui/toolbarStyles';

interface ToolHudProps {
    title: string;
    meta?: string;
    ariaLabel?: string;
    children: React.ReactNode;
}

const ToolHud: React.FC<ToolHudProps> = ({
    title,
    meta,
    ariaLabel,
    children,
}) => (
    <aside
        aria-label={ariaLabel ?? title}
        style={{
            ...hudStripStyle(true),
            position: 'absolute',
            left: `${TOOLBAR.LEFT_OFFSET}px`,
            bottom: `${hudAboveStripBottomPx()}px`,
            zIndex: HUD_STACK.TOOL_HUD_Z_INDEX,
            width: `${TOOL_HUD.WIDTH_PX}px`,
            maxHeight: `${toolHudMaxHeightPx()}px`,
            flexDirection: 'column',
            alignItems: 'stretch',
            gap: `${DROPUP.GAP_PX}px`,
            padding: `${TOOL_HUD.PADDING_Y_PX}px ${TOOL_HUD.PADDING_X_PX}px`,
            overflow: 'hidden',
            pointerEvents: 'auto',
            color: HUD_COLORS.TEXT,
        }}
    >
        <div
            style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'baseline',
                gap: `${DROPUP.GAP_PX}px`,
                flexShrink: 0,
            }}
        >
            <span
                style={{
                    fontSize: `${TOOL_HUD.TITLE_SIZE_PX}px`,
                    textTransform: 'uppercase',
                    letterSpacing: `${TOOL_HUD.TITLE_LETTER_SPACING_PX}px`,
                    color: HUD_COLORS.TEXT,
                }}
            >
                {title}
            </span>
            {meta !== undefined && (
                <span style={{ fontSize: `${TOOL_HUD.MUTED_SIZE_PX}px`, color: HUD_COLORS.TEXT_MUTED }}>
                    {meta}
                </span>
            )}
        </div>
        {children}
    </aside>
);

export default ToolHud;
