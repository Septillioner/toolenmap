import type { EarthLayerMode } from '../../../../types/earth';

import earthDay8k from '../../../../assets/Textures/earth_day_8192.jpg';
import earthNight8k from '../../../../assets/Textures/earth_night_8192.jpg';
import earthClouds8k from '../../../../assets/Textures/earth_clouds_8192.jpg';
import earthBlack8k from '../../../../assets/Textures/earth_black_8192.jpg';
import earthCountry8k from '../../../../assets/Textures/earth_country_8192.jpg';
import earthDay4k from '../../../../../public/textures/planets/earth_day_4096.jpg';
import earthNight4k from '../../../../../public/textures/planets/earth_night_4096.jpg';
import earthClouds4k from '../../../../../public/textures/planets/earth_bump_roughness_clouds_4096.jpg';
import earthFlat4k from '../../../../../public/textures/planets/earth_flat_4096.png';

export type RealisticTextureMode = Exclude<EarthLayerMode, 'black' | 'neon'>;

export interface EarthTextureSet {
    day: string;
    night: string;
    clouds: string;
}

export const BLACK_FLAT_MAP = earthFlat4k;
export const CITY_LIGHTS_TEXTURE_PATH = earthNight4k;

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
        day: earthDay4k,
        night: earthNight4k,
        clouds: earthClouds4k,
    },
};
