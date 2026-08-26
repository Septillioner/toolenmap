import { useCallback, useState } from 'react';

export type SelectedOverlayId = 'orbit' | 'groundTrack' | 'nadir' | 'footprint' | 'trail';

export interface SelectedOverlayVisibility {
    orbit: boolean;
    groundTrack: boolean;
    nadir: boolean;
    footprint: boolean;
    trail: boolean;
}

const DEFAULT_SELECTED_OVERLAY_VISIBILITY: SelectedOverlayVisibility = {
    orbit: true,
    groundTrack: true,
    nadir: true,
    footprint: true,
    trail: true,
};

let sessionOverlayVisibility: SelectedOverlayVisibility = {
    ...DEFAULT_SELECTED_OVERLAY_VISIBILITY,
};

const readSessionOverlayVisibility = (): SelectedOverlayVisibility => ({
    ...DEFAULT_SELECTED_OVERLAY_VISIBILITY,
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
                ...DEFAULT_SELECTED_OVERLAY_VISIBILITY,
                ...current,
                [id]: !current[id],
            };
            writeSessionOverlayVisibility(next);
            return next;
        });
    }, []);

    return { visibility, toggleOverlay };
};
