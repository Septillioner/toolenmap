// Celestrak'taki tüm gruplar kategorilere göre organize edilmiş
export const CELESTRAK_GROUPS = {
    'Special-Interest Satellites': [
        'last-30-days',
        'stations',
        'visual',
        'active',
        'analyst',
        'cosmos-1408-debris',
        'fengyun-1c-debris',
        'iridium-33-debris',
        'cosmos-2251-debris'
    ],

    'Weather & Earth Resources Satellites': [
        'weather',
        'noaa',
        'goes',
        'resource',
        'sarsat',
        'dmc',
        'tdrss',
        'argos',
        'planet',
        'spire'
    ],

    'Communications Satellites': [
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
        'other-comm'
    ],

    'Navigation Satellites': [
        'gnss',
        'gps-ops',
        'glo-ops',
        'galileo',
        'beidou',
        'sbas',
        'nnss',
        'musson'
    ],

    'Scientific Satellites': [
        'science',
        'geodetic',
        'engineering',
        'education'
    ],

    'Miscellaneous Satellites': [
        'military',
        'radar',
        'cubesat',
        'other'
    ]
};

// Tüm grupları düz bir liste olarak
export const ALL_GROUPS = Object.values(CELESTRAK_GROUPS).flat();

// Grup kategorisini bulmak için yardımcı fonksiyon
export function getGroupCategory(groupName) {
    for (const [category, groups] of Object.entries(CELESTRAK_GROUPS)) {
        if (groups.includes(groupName)) {
            return category;
        }
    }
    return 'Unknown';
}
