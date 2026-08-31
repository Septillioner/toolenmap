import {
    Body,
    GeoVector,
    KM_PER_AU,
    RotateVector,
    Rotation_EQJ_EQD,
    type RotationMatrix,
} from 'astronomy-engine';
import { sceneUnitsFromKm } from '../config/base';
import type { SceneCoords } from './orbit';

/** IAU nominal radii, used for apparent-size and mesh geometry. */
export const SUN_RADIUS_KM = 695700;
export const MOON_RADIUS_KM = 1737.4;
export const ASTRONOMICAL_UNIT_KM = KM_PER_AU;

// Scene time is quantized before it reaches the ephemeris. A 60 Hz frame at 1x
// advances ~16 ms and neither body moves measurably in a second, so this only
// removes redundant VSOP87 evaluations — at high clock rates every frame still
// crosses a step and recomputes.
const EPHEMERIS_STEP_MS = 1000;

interface BodySample {
    quantizedMs: number;
    /** Unit direction in scene axes. */
    x: number;
    y: number;
    z: number;
    distanceKm: number;
}

const createSample = (): BodySample => ({
    quantizedMs: Number.NaN,
    x: 1,
    y: 0,
    z: 0,
    distanceKm: 0,
});

const sunSample = createSample();
const moonSample = createSample();

let rotationQuantizedMs = Number.NaN;
let equatorOfDateRotation: RotationMatrix | null = null;

const equatorOfDateRotationAt = (date: Date, quantizedMs: number): RotationMatrix => {
    if (quantizedMs !== rotationQuantizedMs || !equatorOfDateRotation) {
        rotationQuantizedMs = quantizedMs;
        equatorOfDateRotation = Rotation_EQJ_EQD(date);
    }
    return equatorOfDateRotation;
};

/**
 * Astronomy Engine returns apparent geocentric J2000 equatorial (EQJ) vectors.
 * The scene root is the equator-of-date frame that `EarthPickGroup`'s GMST yaw
 * already assumes for satellites, so rotate EQJ to EQD before relabelling axes:
 * EQD X -> scene X, EQD Z -> scene Y, EQD Y -> scene -Z. That is the same map
 * the TEME satellite path uses, so bodies and satellites share one frame.
 */
const sampleBody = (body: Body, sample: BodySample, date: Date): BodySample => {
    const quantizedMs = Math.floor(date.getTime() / EPHEMERIS_STEP_MS) * EPHEMERIS_STEP_MS;
    if (sample.quantizedMs === quantizedMs) {
        return sample;
    }
    const quantizedDate = new Date(quantizedMs);
    const equatorOfDate = RotateVector(
        equatorOfDateRotationAt(quantizedDate, quantizedMs),
        GeoVector(body, quantizedDate, true),
    );
    const lengthAu = Math.hypot(equatorOfDate.x, equatorOfDate.y, equatorOfDate.z);
    sample.quantizedMs = quantizedMs;
    sample.distanceKm = lengthAu * ASTRONOMICAL_UNIT_KM;
    sample.x = equatorOfDate.x / lengthAu;
    sample.y = equatorOfDate.z / lengthAu;
    sample.z = -equatorOfDate.y / lengthAu;
    return sample;
};

/**
 * Apparent geocentric Sun direction. `distance` scales the unit vector — the
 * Sun is drawn at a compressed distance because 1 AU is far past `SCENE.FAR`.
 */
export const sceneSunDirection = <T extends SceneCoords>(
    date: Date,
    target: T,
    distance = 1,
): T => {
    const sample = sampleBody(Body.Sun, sunSample, date);
    target.x = sample.x * distance;
    target.y = sample.y * distance;
    target.z = sample.z * distance;
    return target;
};

/**
 * Apparent geocentric Moon position at its true distance in scene units, so a
 * ground observer sees the real topocentric parallax without extra math.
 */
export const sceneMoonPosition = <T extends SceneCoords>(date: Date, target: T): T => {
    const sample = sampleBody(Body.Moon, moonSample, date);
    const distance = sceneUnitsFromKm(sample.distanceKm);
    target.x = sample.x * distance;
    target.y = sample.y * distance;
    target.z = sample.z * distance;
    return target;
};
