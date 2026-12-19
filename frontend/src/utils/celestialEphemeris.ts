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

const J2000_EPOCH_MS = Date.UTC(2000, 0, 1, 12, 0, 0);
const MS_PER_JULIAN_YEAR = 365.25 * 24 * 60 * 60 * 1000;

/**
 * Stars sit at effectively infinite range, so topocentric look angles use this
 * stand-in distance rather than a parallax special case: at 1e9 scene units the
 * observer's offset from Earth's centre bends the direction by under 1e-9 rad.
 */
export const STAR_TOPOCENTRIC_DISTANCE_SCENE = 1e9;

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
 * True geocentric Sun distance. Look angles must use this and not the mesh's
 * compressed render distance: at 500 scene units the observer's own offset
 * would inject ~7 arcminutes of fake diurnal parallax.
 */
export const sunDistanceSceneUnits = (date: Date): number =>
    sceneUnitsFromKm(sampleBody(Body.Sun, sunSample, date).distanceKm);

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

export const julianYearsSinceJ2000 = (date: Date): number =>
    (date.getTime() - J2000_EPOCH_MS) / MS_PER_JULIAN_YEAR;

/**
 * Advances a J2000 catalog position by proper motion and returns the unit
 * direction in the J2000 equatorial (EQJ) frame.
 *
 * The offset is applied in the local tangent plane rather than by adding to RA
 * and declination directly: near the poles dRA = pmRa / cos(dec) blows up, and
 * Polaris is exactly the star a sky app must not get wrong. `pmRaRadPerYear` is
 * the great-circle rate with cos(dec) already folded in (HYG/Hipparcos
 * convention), so it must not be divided by cos(dec) here.
 */
export const j2000DirectionWithProperMotion = <T extends SceneCoords>(
    raRad: number,
    decRad: number,
    pmRaRadPerYear: number,
    pmDecRadPerYear: number,
    yearsSinceJ2000: number,
    target: T,
): T => {
    const cosDec = Math.cos(decRad);
    const sinDec = Math.sin(decRad);
    const cosRa = Math.cos(raRad);
    const sinRa = Math.sin(raRad);

    const eastOffset = pmRaRadPerYear * yearsSinceJ2000;
    const northOffset = pmDecRadPerYear * yearsSinceJ2000;

    const x = cosDec * cosRa + eastOffset * -sinRa + northOffset * -sinDec * cosRa;
    const y = cosDec * sinRa + eastOffset * cosRa + northOffset * -sinDec * sinRa;
    const z = sinDec + northOffset * cosDec;

    const length = Math.hypot(x, y, z);
    target.x = x / length;
    target.y = y / length;
    target.z = z / length;
    return target;
};

/**
 * Rotation taking an EQJ vector straight into scene axes, as nine row-major
 * components. It is the whole celestial sphere's orientation, so the star field
 * can carry it as one object transform instead of rotating 119k points.
 */
export const sceneBasisFromJ2000 = (date: Date, target: number[]): number[] => {
    const quantizedMs = Math.floor(date.getTime() / EPHEMERIS_STEP_MS) * EPHEMERIS_STEP_MS;
    const rotation = equatorOfDateRotationAt(new Date(quantizedMs), quantizedMs);
    const rot = rotation.rot;

    // Astronomy Engine stores rot[from][to], so the EQD component `row` of an
    // EQJ input is rot[0][row], rot[1][row], rot[2][row]. Scene axes then take
    // EQD X -> scene X, EQD Z -> scene Y, EQD Y -> scene -Z.
    for (let column = 0; column < 3; column++) {
        target[column] = rot[column][0];
        target[3 + column] = rot[column][2];
        target[6 + column] = -rot[column][1];
    }
    return target;
};

/** Applies `sceneBasisFromJ2000` to one EQJ direction. */
export const sceneDirectionFromJ2000 = <T extends SceneCoords>(
    basis: number[],
    source: SceneCoords,
    target: T,
): T => {
    const { x, y, z } = source;
    target.x = basis[0] * x + basis[1] * y + basis[2] * z;
    target.y = basis[3] * x + basis[4] * y + basis[5] * z;
    target.z = basis[6] * x + basis[7] * y + basis[8] * z;
    return target;
};
