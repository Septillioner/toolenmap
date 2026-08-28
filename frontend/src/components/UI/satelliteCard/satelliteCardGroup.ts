import type { Satellite } from '../../../types/satellite';
import {
    CELESTRAK_GROUP_ALL,
    SATELLITE_GROUP_CELESTRAK_NAMES,
    type SatelliteGroupId,
} from '../../../types/earth';

const CELESTRAK_GROUP_STARLINK = SATELLITE_GROUP_CELESTRAK_NAMES.starlink;
const CELESTRAK_GROUP_STATIONS = SATELLITE_GROUP_CELESTRAK_NAMES.iss;
const CELESTRAK_GROUP_GPS = SATELLITE_GROUP_CELESTRAK_NAMES.gps;
const CELESTRAK_GROUP_NOAA = SATELLITE_GROUP_CELESTRAK_NAMES.noaa;

const NAME_PREFIX_STARLINK = 'STARLINK';
const NAME_TOKEN_ISS = 'ISS';
const NAME_TOKEN_ZARYA = 'ZARYA';
const NAME_PREFIX_GPS = 'GPS';
const NAME_PREFIX_NOAA = 'NOAA';
const NAME_TOKEN_SPLIT_PATTERN = /[^A-Z0-9]+/;

interface SatelliteGroupFields {
    groupName?: string;
    group_name?: string;
}

export function readDeclaredGroupName(satellite: Satellite): string | undefined {
    const withGroup = satellite as Satellite & SatelliteGroupFields;
    const declared = withGroup.groupName ?? withGroup.group_name;
    if (typeof declared !== 'string') {
        return undefined;
    }
    const trimmed = declared.trim();
    return trimmed.length > 0 ? trimmed : undefined;
}

function groupIdFromDeclaredName(raw: string): string | null {
    const normalized = raw.trim().toLowerCase();
    if (!normalized || normalized === CELESTRAK_GROUP_ALL) {
        return null;
    }
    if (normalized in SATELLITE_GROUP_CELESTRAK_NAMES) {
        const mapped = SATELLITE_GROUP_CELESTRAK_NAMES[normalized as SatelliteGroupId];
        return mapped === CELESTRAK_GROUP_ALL ? null : mapped;
    }
    return normalized;
}

function nameTokens(name: string): string[] {
    return name.toUpperCase().split(NAME_TOKEN_SPLIT_PATTERN).filter(Boolean);
}

function inferCelestrakGroupIdFromName(name: string): string | null {
    const upperName = name.toUpperCase();
    const tokens = nameTokens(name);

    if (upperName.startsWith(NAME_PREFIX_STARLINK) || tokens[0] === NAME_PREFIX_STARLINK) {
        return CELESTRAK_GROUP_STARLINK;
    }
    if (tokens.includes(NAME_TOKEN_ISS) || tokens.includes(NAME_TOKEN_ZARYA)) {
        return CELESTRAK_GROUP_STATIONS;
    }
    if (tokens[0] === NAME_PREFIX_GPS || tokens.includes(NAME_PREFIX_GPS)) {
        return CELESTRAK_GROUP_GPS;
    }
    if (tokens[0] === NAME_PREFIX_NOAA || tokens.includes(NAME_PREFIX_NOAA)) {
        return CELESTRAK_GROUP_NOAA;
    }
    return null;
}

/** Best-known Celestrak group id for a satellite record, or null. */
export function resolveSatelliteGroupId(satellite: Satellite): string | null {
    const declared = readDeclaredGroupName(satellite);
    if (declared) {
        const fromDeclared = groupIdFromDeclaredName(declared);
        if (fromDeclared) {
            return fromDeclared;
        }
    }
    return inferCelestrakGroupIdFromName(satellite.name);
}
