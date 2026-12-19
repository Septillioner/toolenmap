import React, { useLayoutEffect } from 'react';
import {
    HUD_SAFE_AREA,
    HUD_SEARCH_TOP_VAR,
    HUD_TOP_CONTEXTUAL,
    hudBelowTopContextualTopCss,
    hudOffsetTopCss,
    hudStripStyle,
} from './toolbarStyles';

interface TopContextualStripProps {
    ariaLabel: string;
    children: React.ReactNode;
}

/**
 * Strip at the top of the viewport for controls that only exist in a specific
 * camera context (POV lock, gyro, camera feed). Vertical order at the top of
 * the screen: POV compass band, this strip, then the search panel — which is
 * pushed down for as long as the strip is mounted, because both default to the
 * top-center lane and the search panel is the transient one.
 */
const TopContextualStrip: React.FC<TopContextualStripProps> = ({ ariaLabel, children }) => {
    useLayoutEffect(() => {
        const documentRoot = document.documentElement;
        documentRoot.style.setProperty(HUD_SEARCH_TOP_VAR, hudBelowTopContextualTopCss());
        return () => {
            documentRoot.style.removeProperty(HUD_SEARCH_TOP_VAR);
        };
    }, []);

    return (
        <div
            aria-label={ariaLabel}
            style={{
                position: 'absolute',
                top: hudOffsetTopCss(HUD_TOP_CONTEXTUAL.TOP_PX),
                left: '50%',
                transform: 'translateX(-50%)',
                zIndex: HUD_TOP_CONTEXTUAL.Z_INDEX,
                paddingLeft: HUD_SAFE_AREA.LEFT,
                paddingRight: HUD_SAFE_AREA.RIGHT,
                pointerEvents: 'none',
            }}
        >
            <div
                style={{
                    ...hudStripStyle(false, false),
                    gap: `${HUD_TOP_CONTEXTUAL.GAP_PX}px`,
                    pointerEvents: 'auto',
                    touchAction: 'manipulation',
                }}
            >
                {children}
            </div>
        </div>
    );
};

export default TopContextualStrip;
