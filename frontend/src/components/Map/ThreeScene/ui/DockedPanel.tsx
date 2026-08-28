import React, { useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, X } from 'lucide-react';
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
    hudNumericTextStyle,
    hudOffsetBottomCss,
    hudOffsetTopCss,
} from './toolbarStyles';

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

    useLayoutEffect(() => {
        const dock = dockRef.current;
        const root = hudRootRef.current;
        if (!dock || !root) {
            return;
        }
        const syncSize = () => {
            root.style.setProperty(HUD_DOCK_INLINE_SIZE_VAR, `${dock.offsetWidth}px`);
        };
        syncSize();
        const observer = new ResizeObserver(syncSize);
        observer.observe(dock);
        return () => {
            observer.disconnect();
            root.style.removeProperty(HUD_DOCK_INLINE_SIZE_VAR);
        };
    }, [hudRootRef, isOpen]);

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
            <button
                type="button"
                className={HUD_FOCUSABLE_CLASS}
                onClick={() => setIsOpen(!isOpen)}
                title={tabTitle ?? title}
                style={{
                    width: `${HUD_DOCK.TAB_WIDTH_PX}px`,
                    minWidth: `${HUD_MOBILE.MIN_HIT_TARGET_PX}px`,
                    minHeight: `${HUD_DOCK.TAB_MIN_HEIGHT_PX}px`,
                    alignSelf: HUD_DOCK.TAB_ALIGN_SELF,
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
                {tabBadge != null && (
                    <span
                        style={{
                            ...hudNumericTextStyle(isOpen ? HUD_COLORS.ACCENT : HUD_COLORS.TEXT_MUTED),
                            fontSize: `${HUD_FONT.SMALL_SIZE_PX}px`,
                            fontWeight: 600,
                        }}
                    >
                        {tabBadge}
                    </span>
                )}
            </button>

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
