/**
 * Helper function to pad numbers
 */
const pad = (n: number | string, width: number, z = '0') => {
    n = n + '';
    return n.length >= width ? n : new Array(width - n.length + 1).join(z) + n;
};

/**
 * Reconstructs TLE Line 1 and Line 2 from parsed JSON data.
 * This is an approximation to feed into satellite.js twoline2satrec.
 */
// @ts-ignore
import type { Satellite } from '../types/satellite';

const TLE_LINE1_PREFIX = '1 ';
const TLE_LINE2_PREFIX = '2 ';

export const reconstructTLE = (sat: Satellite) => {
    // PAD ID to 5 chars
    const catId = pad(sat.noradId, 5);
    const classification = sat.classification || 'U';
    const launchYear = sat.id.substring(2, 4);
    const launchNum = sat.id.substring(5, 8);
    const launchPiece = sat.id.substring(8).padEnd(3, ' ');

    // Epoch
    const epochDate = new Date(sat.epoch);
    const year = epochDate.getUTCFullYear() % 100; // 25
    const startOfYear = new Date(Date.UTC(epochDate.getUTCFullYear(), 0, 0));
    const diff = epochDate.getTime() - startOfYear.getTime();
    const oneDay = 1000 * 60 * 60 * 24;
    const dayOfYear = diff / oneDay;
    const dayOfYearStr = dayOfYear.toFixed(8).padStart(12, '0');

    // LINE 1
    const line1 = `1 ${catId}${classification} ${launchYear}${launchNum}${launchPiece} ${pad(year, 2)}${dayOfYearStr}  .00000000  00000-0  00000-0 0  9999`;

    // LINE 2
    const inc = sat.inclination.toFixed(4).padStart(8, ' ');
    const raan = sat.raan.toFixed(4).padStart(8, ' ');
    const ecc = (sat.eccentricity.toFixed(7).split('.')[1] || '0000000');
    const argp = sat.argPericenter.toFixed(4).padStart(8, ' ');
    const ma = sat.meanAnomaly.toFixed(4).padStart(8, ' ');
    const mm = sat.meanMotion.toFixed(8).padStart(11, ' ');
    const rev = pad(sat.revAtEpoch || 0, 5);

    const line2 = `2 ${catId} ${inc} ${raan} ${ecc} ${argp} ${ma} ${mm}${rev}9`;

    return { line1, line2 };
};

export const getTLE = (sat: Satellite) => {
    const { line1, line2 } = sat;
    if (
        line1?.startsWith(TLE_LINE1_PREFIX) &&
        line2?.startsWith(TLE_LINE2_PREFIX)
    ) {
        return { line1, line2 };
    }

    return reconstructTLE(sat);
};
