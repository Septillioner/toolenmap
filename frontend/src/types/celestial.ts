/**
 * A single selectable object in the sky. Sun and Moon are fixed singletons;
 * a star carries its HYG catalog id, never a render slot — slot order is a
 * property of the loaded snapshot and changes with the catalog generation.
 */
export const CelestialKind = {
    Sun: 'sun',
    Moon: 'moon',
    Star: 'star',
} as const;

export type CelestialKind = (typeof CelestialKind)[keyof typeof CelestialKind];

export interface CelestialTarget {
    kind: CelestialKind;
    /** HYG catalog id, or null for Sun and Moon. */
    starId: number | null;
    label: string;
}

export interface StarSearchRow {
    star_id: number;
    hip: number | null;
    hd: number | null;
    proper_name: string | null;
    bayer_flamsteed: string | null;
    constellation: string | null;
    magnitude: number;
    spectral_type: string | null;
    distance_parsec: number | null;
}

export const SUN_TARGET: CelestialTarget = { kind: CelestialKind.Sun, starId: null, label: 'Sun' };
export const MOON_TARGET: CelestialTarget = { kind: CelestialKind.Moon, starId: null, label: 'Moon' };

const HIP_PREFIX = 'HIP ';
const HD_PREFIX = 'HD ';
const STAR_FALLBACK_PREFIX = 'HYG ';

/** Proper name first, then the designations an observer would recognise. */
export const starDisplayLabel = (star: StarSearchRow): string => {
    if (star.proper_name) {
        return star.proper_name;
    }
    if (star.bayer_flamsteed) {
        return star.bayer_flamsteed;
    }
    if (star.hip !== null) {
        return `${HIP_PREFIX}${star.hip}`;
    }
    if (star.hd !== null) {
        return `${HD_PREFIX}${star.hd}`;
    }
    return `${STAR_FALLBACK_PREFIX}${star.star_id}`;
};

export const starTargetFrom = (star: StarSearchRow): CelestialTarget => ({
    kind: CelestialKind.Star,
    starId: star.star_id,
    label: starDisplayLabel(star),
});

export const isSameCelestialTarget = (
    left: CelestialTarget | null,
    right: CelestialTarget | null,
): boolean => {
    if (left === null || right === null) {
        return left === right;
    }
    return left.kind === right.kind && left.starId === right.starId;
};
