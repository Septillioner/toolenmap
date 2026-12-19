import React, { useRef, useState } from 'react';
import { X } from 'lucide-react';
import DockTabButton from './DockTabButton';
import { useHudSizeVars } from '../hooks/useHudSizeVars';
import {
    DROPUP,
    HUD_COLORS,
    HUD_DOCK,
    HUD_DOCK_INLINE_SIZE_VAR,
    HUD_FONT,
    HUD_MOBILE,
    HUD_SAFE_AREA,
    HUD_STACK,
    TOOLBAR,
    hudOffsetBottomCss,
    hudOffsetTopCss,
} from './toolbarStyles';

const BORDER_NONE = 'none';
const HUD_FOCUSABLE_CLASS = 'hud-focusable';
const HEADER_PADDING_Y_PX = 10;
const HEADER_PADDING_X_PX = 12;
const PANEL_RADIUS = `${DROPUP.BORDER_RADIUS_PX}px 0 0 ${DROPUP.BORDER_RADIUS_PX}px`;

interface DockedPanelProps {
    title: string;
    tabIcon: React.ReactNode;
    tabTitle?: string;
    /** Shown on the collapsed tab so the closed dock still reports its state. */
    tabBadge?: string;
    defaultOpen?: boolean;
    hudRootRef: React.RefObject<HTMLElement | null>;
    footer?: React.ReactNode;
    children: React.ReactNode;
}

const DockedPanel: React.FC<DockedPanelProps> = ({
    title,
    tabIcon,
    tabTitle,
    tabBadge,
    defaultOpen = false,
    hudRootRef,
    footer,
    children,
}) => {
    const [isOpen, setIsOpen] = useState(defaultOpen);
    const dockRef = useRef<HTMLDivElement>(null);

    useHudSizeVars(dockRef, hudRootRef, { inlineSizeVar: HUD_DOCK_INLINE_SIZE_VAR });

    return (
        <div
            ref={dockRef}
            style={{
                position: 'absolute',
                top: hudOffsetTopCss(HUD_DOCK.EDGE_INSET_PX),
                bottom: hudOffsetBottomCss(HUD_DOCK.EDGE_INSET_PX),
                right: HUD_SAFE_AREA.RIGHT,
                zIndex: HUD_STACK.DOCK_Z_INDEX,
                display: 'flex',
                alignItems: 'stretch',
                fontFamily: HUD_FONT.FAMILY,
                touchAction: 'manipulation',
            }}
        >
            <DockTabButton
                title={tabTitle ?? title}
                icon={tabIcon}
                badge={tabBadge}
                isOpen={isOpen}
                onClick={() => setIsOpen(!isOpen)}
                alignSelf={HUD_DOCK.TAB_ALIGN_SELF}
            />

            <div
                style={{
                    width: isOpen
                        ? `min(${HUD_DOCK.PANEL_WIDTH_OPEN_PX}px, calc(100vw - ${HUD_DOCK.TAB_WIDTH_PX}px - ${TOOLBAR.LEFT_OFFSET}px - ${HUD_SAFE_AREA.LEFT} - ${HUD_SAFE_AREA.RIGHT}))`
                        : `${HUD_DOCK.PANEL_WIDTH_CLOSED_PX}px`,
                    height: '100%',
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
                        {footer}
                    </>
                )}
            </div>
        </div>
    );
};

export default DockedPanel;
