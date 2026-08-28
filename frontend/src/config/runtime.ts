import { isDeveloperToolsQueryEnabled } from '../debugQuery';

export const DEBUG_CONFIG = {
    PERF_LOG: import.meta.env.DEV,
    // Developer Tools HUD: DEV, or a measurement build with VITE_ENABLE_DEVTOOLS=true + ?devtools=1.
    // Default production ignores ?devtools=1.
    DEVELOPER_TOOLS: import.meta.env.DEV || isDeveloperToolsQueryEnabled(),
};

export const SUN_CONFIG = {
    LIGHT_INTENSITY: 2.6,
    LIGHT_COLOR: 0xfff4e5,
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
