// Map boot (layer, country lines, which Celestrak groups load, groups dock open/closed):
// types/earth.ts — DEFAULT_EARTH_LAYER, DEFAULT_BORDER_MODE,
// DEFAULT_SELECTED_CELESTRAK_GROUPS, DEFAULT_GROUP_SIDEBAR_OPEN, PINNED_CELESTRAK_GROUPS.

import { EARTH_RADIUS, EARTH_SEGMENTS } from './base';

const EARTH_LAND_SHELL_SCALE = 1.0015;
const EARTH_BORDER_SHELL_SCALE = 1.003;
const EARTH_COUNTRY_OUTLINE_RADIUS_SCALE = 1.0025;
const EARTH_CITY_LIGHTS_SHELL_SCALE = 1.002;
const EARTH_NEON_LINE_HALO_SCALE = 1.004;
const EARTH_GRID_RADIUS_SCALE = 1.001;

const EARTH_SURFACE_SHELL_SCALES = [
    EARTH_LAND_SHELL_SCALE,
    EARTH_BORDER_SHELL_SCALE,
    EARTH_COUNTRY_OUTLINE_RADIUS_SCALE,
    EARTH_CITY_LIGHTS_SHELL_SCALE,
    EARTH_NEON_LINE_HALO_SCALE,
    EARTH_GRID_RADIUS_SCALE,
] as const;
export const EARTH_MAX_SURFACE_SHELL_SCALE = Math.max(...EARTH_SURFACE_SHELL_SCALES);

// Unlit black globe (default layer): no albedo / land / limb channel may exceed this.
const EARTH_BLACK_CHANNEL_MAX = 0x12;
const RGB_CHANNEL_HEX_WIDTH = 2;

const clampEarthBlackChannel = (channel: number): number =>
    Math.min(Math.max(0, Math.round(channel)), EARTH_BLACK_CHANNEL_MAX);

const earthBlackHex = (r: number, g: number, b: number): string => {
    const toPair = (channel: number) =>
        clampEarthBlackChannel(channel).toString(16).padStart(RGB_CHANNEL_HEX_WIDTH, '0');
    return `#${toPair(r)}${toPair(g)}${toPair(b)}`;
};

const EARTH_BLACK_MAX_BRIGHTNESS = earthBlackHex(
    EARTH_BLACK_CHANNEL_MAX,
    EARTH_BLACK_CHANNEL_MAX,
    EARTH_BLACK_CHANNEL_MAX,
);
// Pre-clamp sources: ocean #04151f, land #3a5864, limb #537d9f.
const EARTH_BLACK_OCEAN_COLOR = earthBlackHex(0x04, 0x15, 0x1f);
const EARTH_FLAT_LAND_COLOR = earthBlackHex(0x3a, 0x58, 0x64);
const EARTH_BLACK_ATMOSPHERE_COLOR = earthBlackHex(0x53, 0x7d, 0x9f);
const EARTH_BLACK_ATMOSPHERE_OPACITY = 0.55;

export const EARTH_CONFIG = {
    RADIUS: EARTH_RADIUS,
    SEGMENTS: EARTH_SEGMENTS,
    BUMP_SCALE: 0.08,
    ROUGHNESS_LOW: 0.16,
    ROUGHNESS_HIGH: 0.42,
    CLOUD_WHITEN: 1.45,
    NIGHT_LIGHTS_BOOST: 1.75,
    DAY_TERMINATOR_MIN: -0.18,
    DAY_TERMINATOR_MAX: 0.48,
    LAYER_ANISOTROPY: { '8k': 8, '4k': 4 } as const,
    BORDER_TEXTURE_ANISOTROPY: 8,
    BORDER_OVERLAY_STRENGTH: 0.85,
    BORDER_LINE_COLOR: '#8aa4b8',
    // Black layer (default, unlit, lights-off). Do not lower SUN.LIGHT_INTENSITY (8K/4K).
    BLACK_MAX_BRIGHTNESS: EARTH_BLACK_MAX_BRIGHTNESS,
    BLACK_OCEAN_COLOR: EARTH_BLACK_OCEAN_COLOR,
    FLAT_LAND_COLOR: EARTH_FLAT_LAND_COLOR,
    LAND_MASK_EDGE_MIN: 0.18,
    LAND_MASK_EDGE_MAX: 0.58,
    LAND_SHELL_SCALE: EARTH_LAND_SHELL_SCALE,
    BORDER_SHELL_SCALE: EARTH_BORDER_SHELL_SCALE,
    COUNTRY_OUTLINE_RADIUS_SCALE: EARTH_COUNTRY_OUTLINE_RADIUS_SCALE,
    COUNTRY_OUTLINE_OPACITY: 0.25,
    COUNTRY_OUTLINE_RENDER_ORDER: 2,
    WIREFRAME_COLOR: '#3a3a3a',
    WIREFRAME_OPACITY: 0.6,
    GRID_LAT_STEP: 15,
    GRID_LON_STEP: 15,
    GRID_RADIUS_SCALE: EARTH_GRID_RADIUS_SCALE,
    GRID_RENDER_ORDER: 3,
    ATMOSPHERE_SCALE: 1.055,
    ATMOSPHERE_RENDER_ORDER: 4,
    ATMOSPHERE_DAY_COLOR: '#5b9fd4',
    ATMOSPHERE_TWILIGHT_COLOR: '#ff6a2a',
    ATMOSPHERE_FRESNEL_START: 0.55,
    ATMOSPHERE_FRESNEL_POWER: 2.1,
    ATMOSPHERE_GLOBE_MIX_POWER: 1.45,
    ATMOSPHERE_BORDER_ALPHA_SCALE: 0.85,
    BLACK_ATMOSPHERE_COLOR: EARTH_BLACK_ATMOSPHERE_COLOR,
    BLACK_ATMOSPHERE_OPACITY: EARTH_BLACK_ATMOSPHERE_OPACITY,
    BLACK_ATMOSPHERE_FRESNEL_START: 0.58,
    BLACK_ATMOSPHERE_FRESNEL_POWER: 2.2,
    BLACK_ATMOSPHERE_NIGHT_LIMB: 0.32,
    COUNTRY_LINES_LINE_BOOST: 1.2,
    // Black-layer city lights: additive night-side overlay above the flat
    // shells. Intensity stays subtle so the lights-off BLACK_MAX_BRIGHTNESS
    // design still reads. 4K night texture URL is CITY_LIGHTS_TEXTURE_PATH
    // in textureRegistry.ts (Vite-hashed), lazy-loaded on first black frame.
    CITY_LIGHTS_INTENSITY: 0.42,
    CITY_LIGHTS_NIGHT_FADE_MIN: -0.15,
    CITY_LIGHTS_NIGHT_FADE_MAX: 0.05,
    CITY_LIGHTS_SHELL_SCALE: EARTH_CITY_LIGHTS_SHELL_SCALE,
    CITY_LIGHTS_RENDER_ORDER: 2,
    // Neon layer: reuses the black ocean/land shells with these colors plus
    // additive glowing outlines. Fake glow = core pass + a slightly lifted
    // halo pass of the same line geometry (GL linewidth is ignored).
    NEON_BASE_COLOR: '#050810',
    NEON_LAND_COLOR: '#0c1626',
    NEON_LINE_COLOR: '#4db2ff',
    NEON_LINE_CORE_OPACITY: 0.95,
    NEON_LINE_HALO_OPACITY: 0.4,
    NEON_LINE_HALO_SCALE: EARTH_NEON_LINE_HALO_SCALE,
};
