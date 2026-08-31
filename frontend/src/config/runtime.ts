import { isDeveloperToolsQueryEnabled } from '../debugQuery';

export const DEBUG_CONFIG = {
    PERF_LOG: import.meta.env.DEV,
    // Developer Tools HUD: DEV, or a measurement build with VITE_ENABLE_DEVTOOLS=true + ?devtools=1.
    // Default production ignores ?devtools=1.
    DEVELOPER_TOOLS: import.meta.env.DEV || isDeveloperToolsQueryEnabled(),
};

// The Sun cannot sit at its true distance: 1 AU is ~23500 scene units, far
// past SCENE.FAR. It is drawn closer and the mesh is shrunk to keep the real
// apparent diameter (see Sun.ts). The Moon does fit, so it is drawn at its
// true geocentric distance and physical radius.
export const SUN_CONFIG = {
    LIGHT_INTENSITY: 2.6,
    LIGHT_COLOR: 0xfff4e5,
    RENDER_DISTANCE: 500,
    MESH_SEGMENTS: 32,
    MESH_COLOR: 0xffdd44,
};

export const MOON_CONFIG = {
    MESH_SEGMENTS: 48,
    // Lunar regolith is much darker than it looks; brightened for readability.
    COLOR: 0xd8d5cc,
};

export const SCENE_CLOCK_CONFIG = {
    // Simulation speed presets: 0 is the pause preset; Live snaps scene time
    // back to the wall clock and resumes at LIVE_RATE.
    RATES: [0, 1, 10, 60, 600, 3600] as const,
    DEFAULT_RATE: 1 as const,
    LIVE_RATE: 1 as const,
    DISPLAY_TICK_MS: 1000,
    MAX_FRAME_DELTA_MS: 250,
};
