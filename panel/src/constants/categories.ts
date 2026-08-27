export const CELESTRAK_CATEGORY_MAP: Record<string, string[]> = {
    'Special-Interest': [
        'last-30-days',
        'stations',
        'visual',
        'active',
        'analyst',
        'cosmos-1408-debris',
        'fengyun-1c-debris',
        'iridium-33-debris',
        'cosmos-2251-debris',
    ],
    'Weather & Earth': [
        'weather',
        'noaa',
        'goes',
        'resource',
        'sarsat',
        'dmc',
        'tdrss',
        'argos',
        'planet',
        'spire',
    ],
    'Communications': [
        'geo',
        'intelsat',
        'ses',
        'eutelsat',
        'telesat',
        'starlink',
        'oneweb',
        'qianfan',
        'hulianwang',
        'kuiper',
        'iridium-NEXT',
        'orbcomm',
        'globalstar',
        'amateur',
        'satnogs',
        'x-comm',
        'other-comm',
    ],
    'Navigation': [
        'gnss',
        'gps-ops',
        'glo-ops',
        'galileo',
        'beidou',
        'sbas',
        'nnss',
        'musson',
    ],
    'Scientific': [
        'science',
        'geodetic',
        'engineering',
        'education',
    ],
    'Miscellaneous': [
        'military',
        'radar',
        'cubesat',
        'other',
    ],
};

export const ALL_CATEGORIES = [
    'All',
    'Special-Interest',
    'Weather & Earth',
    'Communications',
    'Navigation',
    'Scientific',
    'Miscellaneous',
] as const;

export type CategoryName = (typeof ALL_CATEGORIES)[number];

export const DEFAULT_CATEGORY: CategoryName = 'All';
export const UNKNOWN_CATEGORY = 'General';

export function getGroupCategory(groupName: string): string {
    const normalizedName = groupName.toLowerCase();
    for (const [category, groupList] of Object.entries(CELESTRAK_CATEGORY_MAP)) {
        if (groupList.some((item) => item.toLowerCase() === normalizedName)) {
            return category;
        }
    }
    return UNKNOWN_CATEGORY;
}

export const CATEGORY_COLOR_MAP: Record<string, string> = {
    'Special-Interest': '#38bdf8',
    'Weather & Earth': '#34d399',
    'Communications': '#818cf8',
    'Navigation': '#fbbf24',
    'Scientific': '#a78bfa',
    'Miscellaneous': '#94a3b8',
    'General': '#64748b',
};
