export type ToolId = 'none' | 'radar';
export type ActiveToolId = Exclude<ToolId, 'none'>;

export const ACTIVE_TOOL_IDS: readonly ActiveToolId[] = ['radar'];

export type ObserverSource = 'click' | 'geoip' | 'geolocation' | 'manual';

export interface ObserverLocation {
    lat: number;
    lng: number;
    altM: number;
}

export interface ObserverContext extends ObserverLocation {
    source: ObserverSource;
}

export type ToolOrigin =
    | { kind: 'satellite'; noradId: number }
    | ({ kind: 'observer' } & ObserverLocation);

export const observerToolOrigin = (location: ObserverLocation): ToolOrigin => ({
    kind: 'observer',
    lat: location.lat,
    lng: location.lng,
    altM: location.altM,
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
];

export const toolCatalogEntry = (toolId: ActiveToolId): ToolCatalogEntry | undefined =>
    TOOL_CATALOG.find((entry) => entry.id === toolId);
