import type { EarthLayerMode } from '../../../../types/earth';
import { CONFIG } from '../../../../config';

import earthDay8k from '../../../../assets/Textures/earth_day_8192.jpg';
import earthNight8k from '../../../../assets/Textures/earth_night_8192.jpg';
import earthClouds8k from '../../../../assets/Textures/earth_clouds_8192.jpg';
import earthBlack8k from '../../../../assets/Textures/earth_black_8192.jpg';
import earthCountry8k from '../../../../assets/Textures/earth_country_8192.jpg';

export type RealisticTextureMode = Exclude<EarthLayerMode, 'black' | 'neon'>;

export interface EarthTextureSet {
    day: string;
    night: string;
    clouds: string;
}

export const BLACK_FLAT_MAP = CONFIG.EARTH.FLAT_MAP_PATH;

export const BORDER_TEXTURES: Record<'outline' | 'countrylines', string> = {
    outline: earthBlack8k,
    countrylines: earthCountry8k,
};

export const EARTH_TEXTURE_SETS: Record<RealisticTextureMode, EarthTextureSet> = {
    '8k': {
        day: earthDay8k,
        night: earthNight8k,
        clouds: earthClouds8k,
    },
    '4k': {
        day: '/textures/planets/earth_day_4096.jpg',
        night: '/textures/planets/earth_night_4096.jpg',
        clouds: '/textures/planets/earth_bump_roughness_clouds_4096.jpg',
    },
};
