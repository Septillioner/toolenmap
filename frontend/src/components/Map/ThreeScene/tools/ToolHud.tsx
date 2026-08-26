import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
    DROPUP,
    HUD_COLORS,
    HUD_STACK,
    TOOL_HUD,
    TOOL_HUD_DRAG,
    hudAboveStripBottomCss,
    hudOffsetLeftCss,
    hudPanelMaxHeightCss,
    hudPanelMaxWidthCss,
    hudStripStyle,
    toolHudMaxHeightPx,
} from '../ui/toolbarStyles';
import { useHudLayout } from '../hooks/useHudLayout';

interface ToolHudProps {
    title: string;
    meta?: string;
    ariaLabel?: string;
    children: React.ReactNode;
}

interface ToolHudPosition {
    left: number;
    top: number;
}

interface DragSession {
    pointerId: number;
    startClientX: number;
    startClientY: number;
    originLeft: number;
    originTop: number;
    width: number;
    height: number;
}

const HANDLE_LABEL = 'Drag to move';

let sessionToolHudPosition: ToolHudPosition | null = null;

const parentRectOf = (panel: HTMLElement): DOMRect => {
    const parent = panel.offsetParent;
    if (parent instanceof HTMLElement) {
        return parent.getBoundingClientRect();
    }
    return new DOMRect(0, 0, window.innerWidth, window.innerHeight);
};

const cssPositionFromViewport = (
    viewportLeft: number,
    viewportTop: number,
    parentRect: DOMRect,
): ToolHudPosition => ({
    left: viewportLeft - parentRect.left,
    top: viewportTop - parentRect.top,
});

const clampToolHudPosition = (
    left: number,
    top: number,
    width: number,
    height: number,
    parentRect: DOMRect,
): ToolHudPosition => {
    const padding = TOOL_HUD_DRAG.CLAMP_PADDING_PX;
    const minVisibleWidth = Math.min(TOOL_HUD_DRAG.MIN_VISIBLE_WIDTH_PX, width);
    const minVisibleHeight = Math.min(TOOL_HUD_DRAG.HANDLE_HEIGHT_PX, height);
    const minViewportLeft = padding - (width - minVisibleWidth);
    const maxViewportLeft = window.innerWidth - padding - minVisibleWidth;
    const minViewportTop = padding;
    const maxViewportTop = window.innerHeight - padding - minVisibleHeight;
    const viewportLeft = parentRect.left + left;
    const viewportTop = parentRect.top + top;
    const clampedViewportLeft = maxViewportLeft < minViewportLeft
        ? padding
        : Math.min(Math.max(viewportLeft, minViewportLeft), maxViewportLeft);
    const clampedViewportTop = maxViewportTop < minViewportTop
        ? padding
        : Math.min(Math.max(viewportTop, minViewportTop), maxViewportTop);

    return cssPositionFromViewport(clampedViewportLeft, clampedViewportTop, parentRect);
};

const ToolHud: React.FC<ToolHudProps> = ({
    title,
    meta,
    ariaLabel,
    children,
}) => {
    const { isCompact } = useHudLayout();
    const panelRef = useRef<HTMLElement>(null);
    const dragRef = useRef<DragSession | null>(null);
    const [position, setPosition] = useState<ToolHudPosition | null>(
        () => sessionToolHudPosition,
    );
    const [isDragging, setIsDragging] = useState(false);

    const commitPosition = useCallback((next: ToolHudPosition, width: number, height: number) => {
        const panel = panelRef.current;
        if (!panel) {
            return;
        }
        const clamped = clampToolHudPosition(
            next.left,
            next.top,
            width,
            height,
            parentRectOf(panel),
        );
        sessionToolHudPosition = clamped;
        setPosition((previous) => {
            if (previous && previous.left === clamped.left && previous.top === clamped.top) {
                return previous;
            }
            return clamped;
        });
    }, []);

    useLayoutEffect(() => {
        const panel = panelRef.current;
        const current = sessionToolHudPosition;
        if (!panel || !current) {
            return;
        }
        const rect = panel.getBoundingClientRect();
        commitPosition(current, rect.width, rect.height);
    }, [commitPosition]);

    useEffect(() => {
        const onResize = () => {
            const panel = panelRef.current;
            const current = sessionToolHudPosition;
            if (!panel || !current) {
                return;
            }
            const rect = panel.getBoundingClientRect();
            commitPosition(current, rect.width, rect.height);
        };
        window.addEventListener('resize', onResize);
        return () => {
            window.removeEventListener('resize', onResize);
        };
    }, [commitPosition]);

    const onHandlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
        if (event.button !== 0) {
            return;
        }
        const panel = panelRef.current;
        if (!panel) {
            return;
        }
        event.preventDefault();
        event.stopPropagation();
        const rect = panel.getBoundingClientRect();
        const origin = cssPositionFromViewport(rect.left, rect.top, parentRectOf(panel));
        dragRef.current = {
            pointerId: event.pointerId,
            startClientX: event.clientX,
            startClientY: event.clientY,
            originLeft: origin.left,
            originTop: origin.top,
            width: rect.width,
            height: rect.height,
        };
        event.currentTarget.setPointerCapture(event.pointerId);
        setIsDragging(true);
        commitPosition(origin, rect.width, rect.height);
    };

    const onHandlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
        const drag = dragRef.current;
        if (!drag || event.pointerId !== drag.pointerId) {
            return;
        }
        event.preventDefault();
        commitPosition(
            {
                left: drag.originLeft + (event.clientX - drag.startClientX),
                top: drag.originTop + (event.clientY - drag.startClientY),
            },
            drag.width,
            drag.height,
        );
    };

    const endDrag = (event: React.PointerEvent<HTMLDivElement>) => {
        const drag = dragRef.current;
        if (!drag || event.pointerId !== drag.pointerId) {
            return;
        }
        dragRef.current = null;
        setIsDragging(false);
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
        }
    };

    const placementStyle = position
        ? {
            left: `${position.left}px`,
            top: `${position.top}px`,
            bottom: 'auto' as const,
        }
        : {
            left: hudOffsetLeftCss(TOOL_HUD_DRAG.DEFAULT_LEFT_PX),
            bottom: hudAboveStripBottomCss(),
        };

    return (
        <aside
            ref={panelRef}
            aria-label={ariaLabel ?? title}
            style={{
                ...hudStripStyle(true),
                position: 'absolute',
                ...placementStyle,
                zIndex: HUD_STACK.TOOL_HUD_Z_INDEX,
                width: hudPanelMaxWidthCss(TOOL_HUD.WIDTH_PX),
                maxWidth: hudPanelMaxWidthCss(TOOL_HUD.WIDTH_PX),
                maxHeight: hudPanelMaxHeightCss(toolHudMaxHeightPx(isCompact), { isCompact }),
                flexDirection: 'column',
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
                onPointerDown={onHandlePointerDown}
                onPointerMove={onHandlePointerMove}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                onLostPointerCapture={endDrag}
                aria-label={HANDLE_LABEL}
                aria-grabbed={isDragging}
                title={HANDLE_LABEL}
                style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: `${DROPUP.GAP_PX}px`,
                    flexShrink: 0,
                    minHeight: `${TOOL_HUD_DRAG.HANDLE_HEIGHT_PX}px`,
                    margin: `-${TOOL_HUD.PADDING_Y_PX}px -${TOOL_HUD.PADDING_X_PX}px 0`,
                    padding: `${TOOL_HUD.PADDING_Y_PX}px ${TOOL_HUD.PADDING_X_PX}px`,
                    background: HUD_COLORS.HEADER_FILL,
                    boxSizing: 'border-box',
                    cursor: isDragging ? 'grabbing' : 'grab',
                    userSelect: 'none',
                    touchAction: 'none',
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
};

export default ToolHud;
