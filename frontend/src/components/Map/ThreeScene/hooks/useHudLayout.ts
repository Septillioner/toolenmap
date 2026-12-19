import { useEffect, useState } from 'react';
import {
    HUD_BREAKPOINT_PX,
    HUD_DESKTOP,
    HUD_MOBILE,
} from '../ui/toolbarStyles';

const compactMediaQuery = (): string =>
    `(max-width: ${HUD_BREAKPOINT_PX - 1}px)`;

const readIsCompact = (): boolean => {
    if (typeof window === 'undefined') {
        return false;
    }
    return window.matchMedia(compactMediaQuery()).matches;
};

export const useHudLayout = () => {
    const [isCompact, setIsCompact] = useState(readIsCompact);

    useEffect(() => {
        const media = window.matchMedia(compactMediaQuery());
        const sync = () => {
            setIsCompact(media.matches);
        };
        sync();
        media.addEventListener('change', sync);
        return () => {
            media.removeEventListener('change', sync);
        };
    }, []);

    return {
        isCompact,
        buttonSizePx: isCompact
            ? HUD_MOBILE.MIN_HIT_TARGET_PX
            : HUD_DESKTOP.BUTTON_SIZE_PX,
    };
};
