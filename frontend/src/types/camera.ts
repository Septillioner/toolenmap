// Named orbit-mode enum (erasableSyntaxOnly: const object, not a TS enum).
// Persist this in UI state — not a boolean.
export const CameraOrbitMode = {
    Target: 'target',
    Globe: 'globe',
    Pov: 'pov',
} as const;

export type CameraOrbitMode = (typeof CameraOrbitMode)[keyof typeof CameraOrbitMode];

export const DEFAULT_CAMERA_ORBIT_MODE: CameraOrbitMode = CameraOrbitMode.Target;

/**
 * Product-level split. Home is the orbital map (Target / Globe are its two
 * camera framings); Pov is the ground-observer first-person view. Keep the
 * orbit mode as the single persisted state — this is a projection of it.
 */
export const AppMode = {
    Home: 'home',
    Pov: 'pov',
} as const;

export type AppMode = (typeof AppMode)[keyof typeof AppMode];

export const HOME_CAMERA_ORBIT_MODES: readonly CameraOrbitMode[] = [
    CameraOrbitMode.Target,
    CameraOrbitMode.Globe,
];

export const DEFAULT_HOME_CAMERA_ORBIT_MODE: CameraOrbitMode = DEFAULT_CAMERA_ORBIT_MODE;

export const appModeOf = (mode: CameraOrbitMode): AppMode =>
    mode === CameraOrbitMode.Pov ? AppMode.Pov : AppMode.Home;

export const isHomeOrbitMode = (mode: CameraOrbitMode): boolean =>
    appModeOf(mode) === AppMode.Home;

export const isEarthLookOrbitMode = (mode: CameraOrbitMode): boolean =>
    mode === CameraOrbitMode.Globe || mode === CameraOrbitMode.Pov;
