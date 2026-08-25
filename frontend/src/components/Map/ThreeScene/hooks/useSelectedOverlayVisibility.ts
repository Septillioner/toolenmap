import { useCallback, useState } from 'react';

export type SelectedOverlayId = 'orbit' | 'groundTrack' | 'footprint' | 'trail';

export interface SelectedOverlayVisibility {
    orbit: boolean;
    groundTrack: boolean;
    footprint: boolean;
    trail: boolean;
}

const DEFAULT_SELECTED_OVERLAY_VISIBILITY: SelectedOverlayVisibility = {
    orbit: true,
    groundTrack: true,
    footprint: true,
    trail: true,
};

let sessionOverlayVisibility: SelectedOverlayVisibility = {
    ...DEFAULT_SELECTED_OVERLAY_VISIBILITY,
};

const readSessionOverlayVisibility = (): SelectedOverlayVisibility => ({
    ...sessionOverlayVisibility,
});

const writeSessionOverlayVisibility = (next: SelectedOverlayVisibility): void => {
    sessionOverlayVisibility = { ...next };
};

export const useSelectedOverlayVisibility = () => {
    const [visibility, setVisibility] = useState(readSessionOverlayVisibility);

    const toggleOverlay = useCallback((id: SelectedOverlayId) => {
        setVisibility((current) => {
            const next: SelectedOverlayVisibility = {
                ...current,
                [id]: !current[id],
            };
            writeSessionOverlayVisibility(next);
            return next;
        });
    }, []);

    return { visibility, toggleOverlay };
};
