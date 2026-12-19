export type ToolId = 'none' | 'radar' | 'passes';
export type ActiveToolId = Exclude<ToolId, 'none'>;

export const ACTIVE_TOOL_IDS: readonly ActiveToolId[] = ['radar', 'passes'];

export type ObserverSource = 'click' | 'geoip' | 'geolocation' | 'manual';

export interface ObserverLocation {
    lat: number;
    lng: number;
    altM: number;
}

export interface ObserverContext extends ObserverLocation {
    source: ObserverSource;
}

/**
 * Tool origin never carries coordinates: the station lives in a single
 * `homePosition` snapshot that Radar and Passes both read.
 */
export type ToolOrigin =
    | { kind: 'satellite'; noradId: number }
    | { kind: 'home' };

export const HOME_TOOL_ORIGIN: ToolOrigin = { kind: 'home' };

export const satelliteToolOrigin = (noradId: number): ToolOrigin => ({
    kind: 'satellite',
    noradId,
});

export interface ToolCatalogEntry {
    id: ActiveToolId;
    label: string;
    title: string;
}

export const TOOL_CATALOG: readonly ToolCatalogEntry[] = [
    {
        id: 'radar',
        label: 'Radar',
        title: 'Range rings and nearby satellites',
    },
    {
        id: 'passes',
        label: 'Passes',
        title: 'Upcoming passes over your station',
    },
];

export const toolCatalogEntry = (toolId: ActiveToolId): ToolCatalogEntry | undefined =>
    TOOL_CATALOG.find((entry) => entry.id === toolId);
