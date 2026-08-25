// Named orbit-mode enum (erasableSyntaxOnly: const object, not a TS enum).
// Persist this in UI state — not a boolean.
export const CameraOrbitMode = {
    Target: 'target',
    Globe: 'globe',
    Pov: 'pov',
} as const;

export type CameraOrbitMode = (typeof CameraOrbitMode)[keyof typeof CameraOrbitMode];

export const DEFAULT_CAMERA_ORBIT_MODE: CameraOrbitMode = CameraOrbitMode.Target;

export const isEarthLookOrbitMode = (mode: CameraOrbitMode): boolean =>
    mode === CameraOrbitMode.Globe || mode === CameraOrbitMode.Pov;
