export type EarthLayerMode = '8k' | '4k' | 'black';
export type BorderMode = 'none' | 'outline' | 'countrylines';

export interface EarthSettings {
    layer: EarthLayerMode;
    border: BorderMode;
    wireframe: boolean;
}

export const EARTH_LAYER_OPTIONS: { id: EarthLayerMode; label: string; description?: string }[] = [
    { id: '8k', label: '8K', description: 'High resolution realistic Earth' },
    { id: '4k', label: '4K', description: '4K textures for better performance' },
    { id: 'black', label: 'Black', description: 'Dark ocean shell with optional overlays' },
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

export const CELESTRAK_GROUP_ALL = 'all';
export const DEFAULT_CELESTRAK_GROUP = 'stations';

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

export function mapUiGroupIdsToCelestrak(groupIds: readonly string[]): string[] {
    return groupIds.map((id) => {
        if (id in SATELLITE_GROUP_CELESTRAK_NAMES) {
            return SATELLITE_GROUP_CELESTRAK_NAMES[id as SatelliteGroupId];
        }
        return id;
    });
}
