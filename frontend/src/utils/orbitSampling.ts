import * as satellite from 'satellite.js';
import type { Satellite } from '../types/satellite';
import { CONFIG } from '../config';
import { getTLE } from './tle';
import { geodeticToEarthPickLocal, getOrbitalPeriodMinutes } from './orbit';

export const ORBIT_POSITION_COMPONENTS = 3;
export const MS_PER_MINUTE = 60_000;

const HALF_TURN_RADIANS = Math.PI;
const FULL_TURN_RADIANS = Math.PI * 2;

const normalizeLongitudeRad = (longitude: number): number =>
    longitude - FULL_TURN_RADIANS * Math.floor((longitude + HALF_TURN_RADIANS) / FULL_TURN_RADIANS);

/**
 * True ground track over one orbital period: unlike sampleOrbitScenePoints this
 * uses the GMST of each sample time, so Earth rotation drift is included and the
 * points are Earth-fixed geography. Height is replaced with surfaceLiftKm.
 * Normalized sample longitudes (radians, [-pi, pi)) go to outLongitudes so the
 * caller can split segments that cross the antimeridian.
 */
export function sampleGroundTrackScenePoints(
    satelliteObj: Satellite,
    now: Date,
    segments: number,
    surfaceLiftKm: number,
    outPoints: Float32Array,
    outLongitudes: Float64Array,
): number {
    const { line1, line2 } = getTLE(satelliteObj);
    let satrec;
    try {
        satrec = satellite.twoline2satrec(line1, line2);
    } catch {
        return 0;
    }

    const orbitalPeriodMinutes = getOrbitalPeriodMinutes(satrec.no);
    const maxPoints = Math.min(
        Math.floor(outPoints.length / ORBIT_POSITION_COMPONENTS),
        outLongitudes.length,
    );
    let written = 0;

    for (let i = 0; i <= segments && written < maxPoints; i++) {
        const minuteOffset = (i / segments) * orbitalPeriodMinutes;
        const timeStep = new Date(now.getTime() + minuteOffset * MS_PER_MINUTE);
        const positionAndVelocity = satellite.propagate(satrec, timeStep);
        if (!positionAndVelocity) {
            continue;
        }
        const positionEci = positionAndVelocity.position;
        if (!positionEci || typeof positionEci === 'boolean') {
            continue;
        }

        const geodetic = satellite.eciToGeodetic(positionEci, satellite.gstime(timeStep));
        geodetic.height = surfaceLiftKm;
        const { x, y, z } = geodeticToEarthPickLocal(geodetic);
        const idx = written * ORBIT_POSITION_COMPONENTS;
        outPoints[idx] = x;
        outPoints[idx + 1] = y;
        outPoints[idx + 2] = z;
        outLongitudes[written] = normalizeLongitudeRad(geodetic.longitude);
        written += 1;
    }

    return written;
}

export function sampleOrbitScenePoints(
    satelliteObj: Satellite,
    now: Date,
    segments: number,
    out: Float32Array,
): number {
    const { line1, line2 } = getTLE(satelliteObj);
    let satrec;
    try {
        satrec = satellite.twoline2satrec(line1, line2);
    } catch {
        return 0;
    }

    const referenceGmst = satellite.gstime(now);
    const orbitalPeriodMinutes = getOrbitalPeriodMinutes(satrec.no);
    const predictionSpanMinutes = orbitalPeriodMinutes * CONFIG.ORBIT.PREDICTION_MULTIPLIER;
    const maxPoints = Math.floor(out.length / ORBIT_POSITION_COMPONENTS);
    let written = 0;

    for (let i = 0; i <= segments && written < maxPoints; i++) {
        const minuteOffset = (i / segments) * predictionSpanMinutes;
        const timeStep = new Date(now.getTime() + minuteOffset * MS_PER_MINUTE);
        const positionAndVelocity = satellite.propagate(satrec, timeStep);
        if (!positionAndVelocity) {
            continue;
        }
        const positionEci = positionAndVelocity.position;
        if (!positionEci || typeof positionEci === 'boolean') {
            continue;
        }

        const geodetic = satellite.eciToGeodetic(positionEci, referenceGmst);
        const { x, y, z } = geodeticToEarthPickLocal(geodetic);
        const idx = written * ORBIT_POSITION_COMPONENTS;
        out[idx] = x;
        out[idx + 1] = y;
        out[idx + 2] = z;
        written += 1;
    }

    return written;
}
