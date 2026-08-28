import { createContext, useContext } from 'react';

/**
 * Display filter that constrains the displayed satellite set to the selected
 * satellite. Published through context because the Display panel is rendered
 * deep inside the toolbar while the state has to reach the LOD drive in
 * ThreeScene; the alternative was threading four props through MapToolbar.
 */
export interface SelectedSatelliteOnlyFilter {
    isEnabled: boolean;
    /** A selected satellite is in the visible set, so the filter has a target. */
    hasTarget: boolean;
    onToggle: () => void;
}

const noop = (): void => {};

const FILTER_UNAVAILABLE: SelectedSatelliteOnlyFilter = {
    isEnabled: false,
    hasTarget: false,
    onToggle: noop,
};

export const SelectedSatelliteOnlyFilterContext =
    createContext<SelectedSatelliteOnlyFilter>(FILTER_UNAVAILABLE);

export const useSelectedSatelliteOnlyFilter = (): SelectedSatelliteOnlyFilter =>
    useContext(SelectedSatelliteOnlyFilterContext);
