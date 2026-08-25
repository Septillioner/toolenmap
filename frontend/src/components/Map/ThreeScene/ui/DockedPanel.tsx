import React, { useState } from 'react';
import { ChevronLeft, X } from 'lucide-react';
import { DROPUP, HUD_COLORS, HUD_DOCK, HUD_FONT, HUD_MOBILE, HUD_SAFE_AREA, HUD_STACK, TOOLBAR } from './toolbarStyles';

const PANEL_HEIGHT = '40vh';
const PANEL_MIN_HEIGHT_PX = 280;
const PANEL_MAX_HEIGHT_PX = 480;
const BORDER_NONE = 'none';
const HUD_FOCUSABLE_CLASS = 'hud-focusable';
const HEADER_PADDING_Y_PX = 10;
const HEADER_PADDING_X_PX = 12;
const TAB_BORDER_RADIUS = `${TOOLBAR.BORDER_RADIUS}px 0 0 ${TOOLBAR.BORDER_RADIUS}px`;
const PANEL_RADIUS = `${DROPUP.BORDER_RADIUS_PX}px 0 0 ${DROPUP.BORDER_RADIUS_PX}px`;

interface DockedPanelProps {
    title: string;
    tabIcon: React.ReactNode;
    tabTitle?: string;
    defaultOpen?: boolean;
    children: React.ReactNode;
}

const DockedPanel: React.FC<DockedPanelProps> = ({
    title,
    tabIcon,
    tabTitle,
    defaultOpen = false,
    children,
}) => {
    const [isOpen, setIsOpen] = useState(defaultOpen);

    return (
        <div
            style={{
                position: 'absolute',
                top: '50%',
                right: HUD_SAFE_AREA.RIGHT,
                transform: 'translateY(-50%)',
                zIndex: HUD_STACK.DOCK_Z_INDEX,
                display: 'flex',
                alignItems: 'stretch',
                fontFamily: HUD_FONT.FAMILY,
                maxHeight: `min(${PANEL_MAX_HEIGHT_PX}px, calc(100dvh - ${TOOLBAR.BOTTOM_OFFSET * 2}px - ${HUD_SAFE_AREA.TOP} - ${HUD_SAFE_AREA.BOTTOM}))`,
                touchAction: 'manipulation',
            }}
        >
            <button
                type="button"
                className={HUD_FOCUSABLE_CLASS}
                onClick={() => setIsOpen(!isOpen)}
                title={tabTitle ?? title}
                style={{
                    width: `${HUD_DOCK.TAB_WIDTH_PX}px`,
                    minWidth: `${HUD_MOBILE.MIN_HIT_TARGET_PX}px`,
                    minHeight: `${HUD_DOCK.TAB_MIN_HEIGHT_PX}px`,
                    alignSelf: 'center',
                    background: HUD_COLORS.SURFACE,
                    backdropFilter: `blur(${TOOLBAR.STRIP_BLUR_PX}px)`,
                    borderTop: `1px solid ${HUD_COLORS.BORDER_MUTED}`,
                    borderBottom: `1px solid ${HUD_COLORS.BORDER_MUTED}`,
                    borderLeft: `1px solid ${HUD_COLORS.BORDER_MUTED}`,
                    borderRight: isOpen ? BORDER_NONE : `1px solid ${HUD_COLORS.BORDER_MUTED}`,
                    borderRadius: TAB_BORDER_RADIUS,
                    color: isOpen ? HUD_COLORS.ACCENT : HUD_COLORS.TEXT,
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: `${HUD_DOCK.TAB_GAP_PX}px`,
                    padding: `${HUD_DOCK.TAB_PADDING_Y_PX}px ${HUD_DOCK.TAB_PADDING_X_PX}px`,
                    transition: 'all 0.2s ease',
                    outline: 'none',
                }}
            >
                <ChevronLeft
                    size={HUD_DOCK.TAB_CHEVRON_SIZE_PX}
                    style={{
                        transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 0.2s ease',
                    }}
                />
                {tabIcon}
            </button>

            <div
                style={{
                    width: isOpen
                        ? `min(${HUD_DOCK.PANEL_WIDTH_OPEN_PX}px, calc(100vw - ${HUD_DOCK.TAB_WIDTH_PX}px - ${TOOLBAR.LEFT_OFFSET}px - ${HUD_SAFE_AREA.LEFT} - ${HUD_SAFE_AREA.RIGHT}))`
                        : `${HUD_DOCK.PANEL_WIDTH_CLOSED_PX}px`,
                    height: PANEL_HEIGHT,
                    minHeight: `${PANEL_MIN_HEIGHT_PX}px`,
                    maxHeight: `${PANEL_MAX_HEIGHT_PX}px`,
                    overflow: 'hidden',
                    background: HUD_COLORS.SURFACE_SOLID,
                    backdropFilter: `blur(${DROPUP.BLUR_PX}px)`,
                    borderTop: isOpen ? `1px solid ${HUD_COLORS.BORDER}` : BORDER_NONE,
                    borderBottom: isOpen ? `1px solid ${HUD_COLORS.BORDER}` : BORDER_NONE,
                    borderLeft: isOpen ? `1px solid ${HUD_COLORS.BORDER}` : BORDER_NONE,
                    borderRight: BORDER_NONE,
                    borderRadius: PANEL_RADIUS,
                    boxShadow: isOpen ? HUD_COLORS.SHADOW_DROPUP : 'none',
                    transition: 'width 0.25s ease',
                    display: 'flex',
                    flexDirection: 'column',
                    color: HUD_COLORS.TEXT,
                }}
            >
                {isOpen && (
                    <>
                        <div
                            style={{
                                padding: `${HEADER_PADDING_Y_PX}px ${HEADER_PADDING_X_PX}px`,
                                background: HUD_COLORS.HEADER_FILL,
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                borderBottom: `1px solid ${HUD_COLORS.BORDER_MUTED}`,
                                fontSize: `${HUD_DOCK.TITLE_SIZE_PX}px`,
                                fontWeight: HUD_DOCK.TITLE_WEIGHT,
                                flexShrink: 0,
                            }}
                        >
                            <span>{title}</span>
                            <button
                                type="button"
                                className={HUD_FOCUSABLE_CLASS}
                                onClick={() => setIsOpen(false)}
                                style={{
                                    background: 'none',
                                    border: 'none',
                                    color: HUD_COLORS.TEXT_MUTED,
                                    cursor: 'pointer',
                                    padding: `${HUD_MOBILE.CLOSE_HIT_PADDING_PX}px`,
                                    display: 'flex',
                                    outline: 'none',
                                    minWidth: `${HUD_MOBILE.MIN_HIT_TARGET_PX}px`,
                                    minHeight: `${HUD_MOBILE.MIN_HIT_TARGET_PX}px`,
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    boxSizing: 'border-box',
                                    touchAction: 'manipulation',
                                }}
                            >
                                <X size={HUD_DOCK.CLOSE_ICON_SIZE_PX} />
                            </button>
                        </div>
                        <div style={{ flex: 1, overflowY: 'auto', minHeight: 0 }}>
                            {children}
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};

export default DockedPanel;
