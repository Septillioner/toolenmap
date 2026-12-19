import { useEffect, useRef } from 'react';
import { CONFIG } from '../../../../../config';
import type { PovIndicatorLabel, PovIndicatorWriter } from '../../hooks/usePovHud';
import { HUD_COLORS, HUD_FONT, HUD_STACK } from '../toolbarStyles';
import { formatDegrees } from './povHudFormat';
import { povHudNumericStyle, povHudPanelStyle } from './povHudStyles';

const HIDDEN_OPACITY = '0';
const ARROW_GLYPH = '\u25b6';
const BELOW_HORIZON_LABEL = 'Below horizon';
const SEPARATOR = '\u00b7';
const LABEL_GAP_PX = 6;

interface OffscreenTargetIndicatorProps {
    label: PovIndicatorLabel | null;
    writerRef: React.MutableRefObject<PovIndicatorWriter | null>;
}

/**
 * Edge-pinned marker for the selected satellite while it is outside the view.
 * Position and opacity are written straight to the DOM from the rAF path so the
 * marker slides smoothly into the reticle instead of popping; the text label
 * follows the throttled telemetry publish.
 */
const OffscreenTargetIndicator = ({ label, writerRef }: OffscreenTargetIndicatorProps) => {
    const rootRef = useRef<HTMLDivElement>(null);
    const arrowRef = useRef<HTMLSpanElement>(null);
    const separationRef = useRef<HTMLSpanElement>(null);
    const lastSeparationDegRef = useRef(Number.NaN);
    const isBelowHorizon = label?.isBelowHorizon ?? false;

    useEffect(() => {
        const applyFrame: PovIndicatorWriter = (frame) => {
            const root = rootRef.current;
            if (!root) {
                return;
            }
            if (!frame) {
                root.style.opacity = HIDDEN_OPACITY;
                return;
            }
            root.style.opacity = String(frame.opacity);
            root.style.transform = `translate3d(${frame.xPx}px, ${frame.yPx}px, 0) translate(-50%, -50%)`;
            const arrow = arrowRef.current;
            if (arrow) {
                arrow.style.transform = `rotate(${frame.arrowRad}rad)`;
            }
            const separationDeg = Math.round(frame.separationDeg);
            if (separationDeg !== lastSeparationDegRef.current && separationRef.current) {
                lastSeparationDegRef.current = separationDeg;
                separationRef.current.textContent = formatDegrees(separationDeg);
            }
        };

        writerRef.current = applyFrame;
        return () => {
            if (writerRef.current === applyFrame) {
                writerRef.current = null;
            }
        };
    }, [writerRef]);

    if (!label) {
        return null;
    }

    return (
        <div
            ref={rootRef}
            aria-hidden="true"
            style={{
                position: 'absolute',
                top: 0,
                left: 0,
                opacity: HIDDEN_OPACITY,
                pointerEvents: 'none',
                zIndex: HUD_STACK.POV_CROSSHAIR_Z_INDEX,
                fontFamily: HUD_FONT.FAMILY,
                color: HUD_COLORS.TEXT,
                willChange: 'transform, opacity',
            }}
        >
            <div
                style={{
                    ...povHudPanelStyle(),
                    display: 'flex',
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: `${LABEL_GAP_PX}px`,
                    whiteSpace: 'nowrap',
                }}
            >
                {!isBelowHorizon && (
                    <span
                        ref={arrowRef}
                        style={{
                            display: 'inline-block',
                            fontSize: `${CONFIG.POV_HUD.INDICATOR_SIZE_PX}px`,
                            lineHeight: 1,
                            color: HUD_COLORS.ACCENT,
                        }}
                    >
                        {ARROW_GLYPH}
                    </span>
                )}
                <span style={povHudNumericStyle(HUD_FONT.TITLE_SIZE_PX)}>{label.targetName}</span>
                <span style={{ color: HUD_COLORS.TEXT_DIM }}>{SEPARATOR}</span>
                {isBelowHorizon ? (
                    <span style={povHudNumericStyle(HUD_FONT.TITLE_SIZE_PX)}>
                        {`${BELOW_HORIZON_LABEL} ${SEPARATOR} ${formatDegrees(label.elevationDeg)}`}
                    </span>
                ) : (
                    <span ref={separationRef} style={povHudNumericStyle(HUD_FONT.TITLE_SIZE_PX)}>
                        {formatDegrees(label.separationDeg)}
                    </span>
                )}
            </div>
        </div>
    );
};

export default OffscreenTargetIndicator;
