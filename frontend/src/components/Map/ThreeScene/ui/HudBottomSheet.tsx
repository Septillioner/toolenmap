import React, { useRef } from 'react';
import {
    HUD_COLORS,
    HUD_MOBILE,
    HUD_SAFE_AREA,
    HUD_SHEET,
    HUD_STACK,
    hudPanelSurfaceStyle,
} from './toolbarStyles';

const HUD_FOCUSABLE_CLASS = 'hud-focusable';
const EXPAND_LABEL = 'Expand details';
const COLLAPSE_LABEL = 'Collapse details';

interface HudBottomSheetProps {
    ariaLabel: string;
    /** Anchors the sheet above whatever already owns the bottom of the screen. */
    bottomCss: string;
    isExpanded: boolean;
    onExpandedChange: (isExpanded: boolean) => void;
    /** Always visible: the answer the user needs without opening anything. */
    collapsedContent: React.ReactNode;
    children: React.ReactNode;
}

/**
 * Compact detail surface. Collapsed it shows a summary; a drag (or tap) on the
 * grab handle reveals the full body. Top-level panel, so it carries the blur.
 */
const HudBottomSheet: React.FC<HudBottomSheetProps> = ({
    ariaLabel,
    bottomCss,
    isExpanded,
    onExpandedChange,
    collapsedContent,
    children,
}) => {
    const dragStartYRef = useRef<number | null>(null);

    const endDrag = (clientY: number) => {
        const startY = dragStartYRef.current;
        dragStartYRef.current = null;
        if (startY == null) {
            return;
        }
        const travel = startY - clientY;
        if (Math.abs(travel) < HUD_SHEET.DRAG_COMMIT_PX) {
            onExpandedChange(!isExpanded);
            return;
        }
        onExpandedChange(travel > 0);
    };

    return (
        <section
            aria-label={ariaLabel}
            style={{
                ...hudPanelSurfaceStyle(),
                position: 'absolute',
                bottom: bottomCss,
                left: HUD_SAFE_AREA.LEFT,
                right: HUD_SAFE_AREA.RIGHT,
                zIndex: HUD_STACK.INFO_Z_INDEX,
                borderRadius: `${HUD_SHEET.RADIUS_PX}px ${HUD_SHEET.RADIUS_PX}px 0 0`,
                display: 'flex',
                flexDirection: 'column',
                maxHeight: `${HUD_SHEET.EXPANDED_MAX_HEIGHT_VH}dvh`,
                transition: HUD_SHEET.TRANSITION,
                pointerEvents: 'auto',
                touchAction: 'none',
            }}
        >
            <button
                type="button"
                className={HUD_FOCUSABLE_CLASS}
                aria-expanded={isExpanded}
                aria-label={isExpanded ? COLLAPSE_LABEL : EXPAND_LABEL}
                title={isExpanded ? COLLAPSE_LABEL : EXPAND_LABEL}
                onPointerDown={(event) => {
                    dragStartYRef.current = event.clientY;
                }}
                onPointerUp={(event) => endDrag(event.clientY)}
                onPointerCancel={() => {
                    dragStartYRef.current = null;
                }}
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: '100%',
                    minHeight: `${HUD_MOBILE.MIN_HIT_TARGET_PX}px`,
                    padding: `${HUD_SHEET.HANDLE_MARGIN_Y_PX}px 0`,
                    background: 'transparent',
                    border: 'none',
                    cursor: 'grab',
                    outline: 'none',
                    flexShrink: 0,
                }}
            >
                <span
                    aria-hidden
                    style={{
                        width: `${HUD_SHEET.HANDLE_WIDTH_PX}px`,
                        height: `${HUD_SHEET.HANDLE_HEIGHT_PX}px`,
                        borderRadius: `${HUD_SHEET.HANDLE_RADIUS_PX}px`,
                        background: HUD_COLORS.BORDER,
                    }}
                />
            </button>

            <div
                style={{
                    padding: `0 ${HUD_SHEET.PADDING_X_PX}px ${HUD_SHEET.PADDING_BOTTOM_PX}px`,
                    flexShrink: 0,
                }}
            >
                {collapsedContent}
            </div>

            {isExpanded && (
                <div
                    style={{
                        padding: `0 ${HUD_SHEET.PADDING_X_PX}px ${HUD_SHEET.PADDING_BOTTOM_PX}px`,
                        overflowY: 'auto',
                        minHeight: 0,
                        flex: 1,
                        touchAction: 'pan-y',
                    }}
                >
                    {children}
                </div>
            )}
        </section>
    );
};

export default HudBottomSheet;
