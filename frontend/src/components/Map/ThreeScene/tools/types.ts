export type ToolId = 'none' | 'radar';
export type ActiveToolId = Exclude<ToolId, 'none'>;
export type ToolOriginPreference = 'flexible' | 'observer';

export const ACTIVE_TOOL_IDS: readonly ActiveToolId[] = ['radar'];

export type ObserverSource = 'click' | 'geoip' | 'geolocation' | 'manual';

export interface ObserverContext {
    lat: number;
    lng: number;
    altM: number;
    source: ObserverSource;
}

export type ToolOrigin =
    | { kind: 'satellite'; noradId: number }
    | { kind: 'observer' };

export interface ToolOriginFallback {
    selectedNoradId: number | null;
    isSelectedVisible: boolean;
}

export interface ToolCatalogEntry {
    id: ActiveToolId;
    label: string;
    title: string;
    originPreference: ToolOriginPreference;
}

export const TOOL_CATALOG: readonly ToolCatalogEntry[] = [
    {
        id: 'radar',
        label: 'Radar',
        title: 'Range rings and nearby satellites',
        originPreference: 'flexible',
    },
];

export const toolCatalogEntry = (toolId: ActiveToolId): ToolCatalogEntry | undefined =>
    TOOL_CATALOG.find((entry) => entry.id === toolId);
