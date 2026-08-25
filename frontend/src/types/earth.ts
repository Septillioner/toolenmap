import type { SatelliteColorMode } from './satellite';
import sharedConstants from '@shared/constants.json';

export type EarthLayerMode = '8k' | '4k' | 'black' | 'neon';
export type BorderMode = 'none' | 'outline' | 'countrylines';

export interface EarthSettings {
    layer: EarthLayerMode;
    border: BorderMode;
    wireframe: boolean;
}

// Boot-time globe. Change these; the scene and layer HUD read them on load.
export const DEFAULT_EARTH_LAYER: EarthLayerMode = 'black';
export const DEFAULT_BORDER_MODE: BorderMode = 'countrylines';

export const EARTH_LAYER_OPTIONS: { id: EarthLayerMode; label: string; description?: string }[] = [
    { id: '8k', label: '8K', description: 'High resolution realistic Earth' },
    { id: '4k', label: '4K', description: '4K textures for better performance' },
    { id: 'black', label: 'Black', description: 'Dark ocean shell with optional overlays' },
    { id: 'neon', label: 'Neon', description: 'Near-black globe with glowing coast and border lines' },
];

export const BORDER_OPTIONS: { id: BorderMode; label: string; description?: string }[] = [
    { id: 'countrylines', label: 'Country Lines', description: 'Political border overlay' },
    { id: 'outline', label: 'Outline', description: 'Dark coast outline overlay' },
    { id: 'none', label: 'None' },
];

export const SATELLITE_GROUPS = [
    { id: 'all', label: 'All Satellites' },
    { id: 'starlink', label: 'Starlink' },
    { id: 'gps', label: 'GPS' },
    { id: 'noaa', label: 'NOAA (Weather)' },
    { id: 'iss', label: 'Space Stations' },
] as const;

export type SatelliteGroupId = (typeof SATELLITE_GROUPS)[number]['id'];

export const CELESTRAK_GROUP_ALL = sharedConstants.GROUP_QUERY_ALL;

export const DEFAULT_CELESTRAK_GROUP = sharedConstants.DEFAULT_GROUP_NAME;

// Groups checked in the sidebar at boot. Use Celestrak names from the groups API
// (same strings as PINNED_CELESTRAK_GROUPS): 'stations', 'starlink', 'gps-ops',
// 'noaa', ...  Add names here to load extra constellations on startup.
// 'all' fetches every group (heavy; ~30k sats, then capped).
export const DEFAULT_SELECTED_CELESTRAK_GROUPS: readonly string[] = [
    DEFAULT_CELESTRAK_GROUP,
];

// Satellite Groups dock: true = panel open on load, false = tab only.
export const DEFAULT_GROUP_SIDEBAR_OPEN = false;

// Sort order at the top of the groups list. Does not select groups at boot.
export const PINNED_CELESTRAK_GROUPS: readonly string[] = [
    'stations',
    'starlink',
    'gps-ops',
    'noaa',
];

export const SATELLITE_GROUP_CELESTRAK_NAMES: Record<SatelliteGroupId, string> = {
    all: CELESTRAK_GROUP_ALL,
    starlink: 'starlink',
    gps: 'gps-ops',
    noaa: 'noaa',
    iss: DEFAULT_CELESTRAK_GROUP,
};

export interface GroupRecipe {
    id: string;
    label: string;
    groups: readonly string[];
    colorMode: SatelliteColorMode;
}

export const GROUP_RECIPES: readonly GroupRecipe[] = [
    {
        id: 'starlink-shell',
        label: 'Starlink shell',
        groups: [SATELLITE_GROUP_CELESTRAK_NAMES.starlink],
        colorMode: 'altitude',
    },
    {
        id: 'gps-vs-starlink',
        label: 'GPS vs Starlink',
        groups: [SATELLITE_GROUP_CELESTRAK_NAMES.starlink, SATELLITE_GROUP_CELESTRAK_NAMES.gps],
        colorMode: 'altitude',
    },
];

export function mapUiGroupIdsToCelestrak(groupIds: readonly string[]): string[] {
    return groupIds.map((id) => {
        if (id in SATELLITE_GROUP_CELESTRAK_NAMES) {
            return SATELLITE_GROUP_CELESTRAK_NAMES[id as SatelliteGroupId];
        }
        return id;
    });
}
