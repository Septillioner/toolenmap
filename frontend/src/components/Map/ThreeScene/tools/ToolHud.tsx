import React from 'react';
import {
    DROPUP,
    HUD_COLORS,
    HUD_STACK,
    TOOL_HUD,
    TOOLBAR,
    hudAboveClockBottomCss,
    hudAboveClockMaxHeightCss,
    hudOffsetLeftCss,
    hudPanelMaxWidthCss,
    hudStripStyle,
    toolHudMaxHeightPx,
} from '../ui/toolbarStyles';
import HudCloseButton from '../ui/HudCloseButton';
import { useHudLayout } from '../hooks/useHudLayout';

interface ToolHudProps {
    title: string;
    meta?: string;
    ariaLabel?: string;
    onClose: () => void;
    children: React.ReactNode;
}

const CLOSE_LABEL = 'Close';
const HEADER_MIN_HEIGHT_PX = DROPUP.BUTTON_HEIGHT_PX;

const ToolHud: React.FC<ToolHudProps> = ({
    title,
    meta,
    ariaLabel,
    onClose,
    children,
}) => {
    const { isCompact } = useHudLayout();

    return (
        <aside
            aria-label={ariaLabel ?? title}
            style={{
                ...hudStripStyle(true),
                position: 'absolute',
                left: hudOffsetLeftCss(TOOLBAR.LEFT_OFFSET),
                bottom: hudAboveClockBottomCss(),
                zIndex: HUD_STACK.TOOL_HUD_Z_INDEX,
                width: hudPanelMaxWidthCss(TOOL_HUD.WIDTH_PX),
                maxWidth: hudPanelMaxWidthCss(TOOL_HUD.WIDTH_PX),
                maxHeight: hudAboveClockMaxHeightCss(toolHudMaxHeightPx(isCompact), { isCompact }),
                flexDirection: 'column',
                flexWrap: 'nowrap',
                alignItems: 'stretch',
                gap: `${DROPUP.GAP_PX}px`,
                padding: `${TOOL_HUD.PADDING_Y_PX}px ${TOOL_HUD.PADDING_X_PX}px`,
                overflow: 'hidden',
                pointerEvents: 'auto',
                touchAction: 'manipulation',
                color: HUD_COLORS.TEXT,
                boxSizing: 'border-box',
            }}
        >
            <div
                style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: `${DROPUP.GAP_PX}px`,
                    flexShrink: 0,
                    minHeight: `${HEADER_MIN_HEIGHT_PX}px`,
                    margin: `-${TOOL_HUD.PADDING_Y_PX}px -${TOOL_HUD.PADDING_X_PX}px 0`,
                    padding: `${TOOL_HUD.PADDING_Y_PX}px ${TOOL_HUD.PADDING_X_PX}px`,
                    background: HUD_COLORS.HEADER_FILL,
                    boxSizing: 'border-box',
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
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: `${DROPUP.GAP_PX}px`,
                        minWidth: 0,
                    }}
                >
                    {meta !== undefined && (
                        <span
                            style={{
                                fontSize: `${TOOL_HUD.MUTED_SIZE_PX}px`,
                                color: HUD_COLORS.TEXT_MUTED,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                            }}
                        >
                            {meta}
                        </span>
                    )}
                    <HudCloseButton onClick={onClose} label={CLOSE_LABEL} />
                </div>
            </div>
            <div
                style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: `${DROPUP.GAP_PX}px`,
                    minHeight: 0,
                    flex: 1,
                    overflowY: 'auto',
                }}
            >
                {children}
            </div>
        </aside>
    );
};

export default ToolHud;
