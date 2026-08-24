import React, { useEffect, useState } from 'react';
import type { Satellite, SatelliteLiveTrack } from '../../types/satellite';
import { MINUTES_PER_DAY } from '../../utils/orbit';
import {
    CELESTRAK_GROUP_ALL,
    SATELLITE_GROUP_CELESTRAK_NAMES,
    type SatelliteGroupId,
} from '../../types/earth';

const CELESTRAK_GROUP_STARLINK = SATELLITE_GROUP_CELESTRAK_NAMES.starlink;
const CELESTRAK_GROUP_STATIONS = SATELLITE_GROUP_CELESTRAK_NAMES.iss;
const CELESTRAK_GROUP_GPS = SATELLITE_GROUP_CELESTRAK_NAMES.gps;
const CELESTRAK_GROUP_NOAA = SATELLITE_GROUP_CELESTRAK_NAMES.noaa;

const SATELLITE_INFO_TOP_PX = 16;
const SATELLITE_INFO_LEFT_PX = 20;
const MISSING_VALUE = '--';
const LAT_LNG_DECIMALS = 4;
const ALTITUDE_DECIMALS = 1;
const SPEED_DECIMALS = 2;
const PERIOD_DECIMALS = 1;
const EPOCH_AGE_DECIMALS = 1;
const MS_PER_HOUR = 60 * 60 * 1000;
const MS_PER_DAY = 24 * MS_PER_HOUR;
const EPOCH_AGE_HOURS_BEFORE_DAYS = 48;

const NAME_PREFIX_STARLINK = 'STARLINK';
const NAME_TOKEN_ISS = 'ISS';
const NAME_TOKEN_ZARYA = 'ZARYA';
const NAME_PREFIX_GPS = 'GPS';
const NAME_PREFIX_NOAA = 'NOAA';
const NAME_TOKEN_SPLIT_PATTERN = /[^A-Z0-9]+/;

const SHOW_IN_GROUP_LABEL = 'Show in group';
const UNKNOWN_GROUP_LABEL = 'Unknown group';
const SHOW_IN_GROUP_BUTTON_MARGIN_TOP_PX = 10;
const SHOW_IN_GROUP_BUTTON_FONT_SIZE_REM = 0.75;
const FOLLOW_LABEL = 'Follow';
const FOLLOW_TOGGLE_MARGIN_TOP_PX = 14;
const FOLLOW_TOGGLE_PADDING_Y_PX = 8;
const FOLLOW_TOGGLE_FONT_SIZE_REM = 0.8;
const FOLLOW_TOGGLE_BORDER_RADIUS_PX = 8;
const TLE_TOGGLE_MARGIN_TOP_PX = 14;
const TLE_TOGGLE_FONT_SIZE_REM = 0.85;
const TLE_SECTION_MARGIN_TOP_PX = 8;

interface SatelliteGroupFields {
    groupName?: string;
    group_name?: string;
}

interface SatelliteInfoProps {
    satellite: Satellite | null;
    onClose: () => void;
    isInVisibleGroup?: boolean;
    onShowInGroup?: (groupId: string) => void;
    liveTrack?: SatelliteLiveTrack | null;
    isFollowing?: boolean;
    onFollowChange?: (following: boolean) => void;
}

function readDeclaredGroupName(satellite: Satellite): string | undefined {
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

function resolveSatelliteGroupId(satellite: Satellite): string | null {
    const declared = readDeclaredGroupName(satellite);
    if (declared) {
        const fromDeclared = groupIdFromDeclaredName(declared);
        if (fromDeclared) {
            return fromDeclared;
        }
    }
    return inferCelestrakGroupIdFromName(satellite.name);
}

function formatSignedDegrees(value: number): string {
    return `${value.toFixed(LAT_LNG_DECIMALS)}°`;
}

function formatAltitudeKm(value: number): string {
    return `${value.toFixed(ALTITUDE_DECIMALS)} km`;
}

function formatSpeedKmS(value: number): string {
    return `${value.toFixed(SPEED_DECIMALS)} km/s`;
}

function formatPeriodMinutes(meanMotionRevPerDay: number): string {
    if (!Number.isFinite(meanMotionRevPerDay) || meanMotionRevPerDay === 0) {
        return MISSING_VALUE;
    }
    const minutes = MINUTES_PER_DAY / meanMotionRevPerDay;
    if (!Number.isFinite(minutes)) {
        return MISSING_VALUE;
    }
    return `${minutes.toFixed(PERIOD_DECIMALS)} min`;
}

function formatEpochAge(epoch: string, nowMs: number): string {
    const epochMs = new Date(epoch).getTime();
    if (!Number.isFinite(epochMs)) {
        return MISSING_VALUE;
    }
    const ageMs = nowMs - epochMs;
    const ageHours = ageMs / MS_PER_HOUR;
    if (Math.abs(ageHours) < EPOCH_AGE_HOURS_BEFORE_DAYS) {
        return `${ageHours.toFixed(EPOCH_AGE_DECIMALS)} h`;
    }
    return `${(ageMs / MS_PER_DAY).toFixed(EPOCH_AGE_DECIMALS)} d`;
}

const SatelliteInfo: React.FC<SatelliteInfoProps> = ({
    satellite,
    onClose,
    isInVisibleGroup = true,
    onShowInGroup,
    liveTrack = null,
    isFollowing = false,
    onFollowChange,
}) => {
    const [isTleOpen, setIsTleOpen] = useState(false);

    useEffect(() => {
        setIsTleOpen(false);
    }, [satellite?.noradId]);

    if (!satellite) return null;

    const resolvedGroupId = resolveSatelliteGroupId(satellite);
    const canShowInGroup = Boolean(resolvedGroupId && onShowInGroup);
    const canEnableFollow = isInVisibleGroup;
    const canToggleFollow = Boolean(onFollowChange) && (isFollowing || canEnableFollow);

    return (
        <div style={{
            position: 'absolute',
            top: `${SATELLITE_INFO_TOP_PX}px`,
            left: `${SATELLITE_INFO_LEFT_PX}px`,
            backgroundColor: 'rgba(0, 0, 0, 0.85)',
            backdropFilter: 'blur(10px)',
            padding: '20px',
            borderRadius: '12px',
            color: '#fff',
            fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
            border: '1px solid rgba(253, 112, 0, 0.3)',
            minWidth: '320px',
            maxWidth: '400px',
            zIndex: 1000,
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)'
        }}>
            {/* Header */}
            <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                marginBottom: '16px',
                borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
                paddingBottom: '12px'
            }}>
                <div>
                    <h3 style={{
                        margin: 0,
                        fontSize: '1.1rem',
                        fontWeight: '600',
                        color: '#fd7000',
                        marginBottom: '4px'
                    }}>
                        {satellite.name}
                    </h3>
                    <div style={{ fontSize: '0.85rem', color: '#aaa' }}>
                        NORAD ID: {satellite.noradId}
                    </div>
                    {!isInVisibleGroup && (
                        <div style={{ fontSize: '0.75rem', color: '#aaa', marginTop: '8px', maxWidth: '260px' }}>
                            Not in the active group set. Orbit is shown from TLE; camera focus skipped.
                            <button
                                type="button"
                                disabled={!canShowInGroup}
                                onClick={() => {
                                    if (!resolvedGroupId || !onShowInGroup) {
                                        return;
                                    }
                                    onShowInGroup(resolvedGroupId);
                                }}
                                style={{
                                    display: 'block',
                                    marginTop: `${SHOW_IN_GROUP_BUTTON_MARGIN_TOP_PX}px`,
                                    padding: '6px 12px',
                                    background: canShowInGroup ? 'rgba(253, 112, 0, 0.2)' : 'rgba(255, 255, 255, 0.06)',
                                    border: `1px solid ${canShowInGroup ? 'rgba(253, 112, 0, 0.5)' : 'rgba(255, 255, 255, 0.15)'}`,
                                    borderRadius: '6px',
                                    color: canShowInGroup ? '#fd7000' : '#888',
                                    cursor: canShowInGroup ? 'pointer' : 'not-allowed',
                                    fontSize: `${SHOW_IN_GROUP_BUTTON_FONT_SIZE_REM}rem`,
                                    fontFamily: 'inherit',
                                }}
                            >
                                {resolvedGroupId ? SHOW_IN_GROUP_LABEL : UNKNOWN_GROUP_LABEL}
                            </button>
                        </div>
                    )}
                </div>
                <button
                    onClick={onClose}
                    style={{
                        background: 'transparent',
                        border: 'none',
                        color: '#fff',
                        fontSize: '1.5rem',
                        cursor: 'pointer',
                        padding: '0',
                        lineHeight: '1',
                        opacity: 0.6,
                        transition: 'opacity 0.2s'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.opacity = '1'}
                    onMouseLeave={(e) => e.currentTarget.style.opacity = '0.6'}
                >
                    ×
                </button>
            </div>

            {/* Live operator fields */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <InfoRow
                    label="Latitude"
                    value={liveTrack ? formatSignedDegrees(liveTrack.latitudeDeg) : MISSING_VALUE}
                />
                <InfoRow
                    label="Longitude"
                    value={liveTrack ? formatSignedDegrees(liveTrack.longitudeDeg) : MISSING_VALUE}
                />
                <InfoRow
                    label="Altitude"
                    value={liveTrack ? formatAltitudeKm(liveTrack.altitudeKm) : MISSING_VALUE}
                />
                <InfoRow
                    label="Speed"
                    value={
                        liveTrack && liveTrack.speedKmS !== null && Number.isFinite(liveTrack.speedKmS)
                            ? formatSpeedKmS(liveTrack.speedKmS)
                            : MISSING_VALUE
                    }
                />
                <InfoRow label="Period" value={formatPeriodMinutes(satellite.meanMotion)} />
                <InfoRow label="Epoch age" value={formatEpochAge(satellite.epoch, Date.now())} />
            </div>

            {onFollowChange && (
                <button
                    type="button"
                    disabled={!canToggleFollow}
                    aria-pressed={isFollowing}
                    onClick={() => {
                        if (!canToggleFollow) {
                            return;
                        }
                        onFollowChange(!isFollowing);
                    }}
                    style={{
                        display: 'block',
                        width: '100%',
                        marginTop: `${FOLLOW_TOGGLE_MARGIN_TOP_PX}px`,
                        padding: `${FOLLOW_TOGGLE_PADDING_Y_PX}px 12px`,
                        background: isFollowing ? 'rgba(253, 112, 0, 0.2)' : 'rgba(255, 255, 255, 0.06)',
                        border: `1px solid ${isFollowing ? 'rgba(253, 112, 0, 0.5)' : 'rgba(255, 255, 255, 0.15)'}`,
                        borderRadius: `${FOLLOW_TOGGLE_BORDER_RADIUS_PX}px`,
                        color: isFollowing ? '#fd7000' : '#e0e0e0',
                        cursor: canToggleFollow ? 'pointer' : 'not-allowed',
                        fontFamily: 'inherit',
                        fontSize: `${FOLLOW_TOGGLE_FONT_SIZE_REM}rem`,
                        fontWeight: 600,
                    }}
                >
                    {FOLLOW_LABEL}
                </button>
            )}

            <button
                type="button"
                onClick={() => setIsTleOpen((open) => !open)}
                style={{
                    marginTop: `${TLE_TOGGLE_MARGIN_TOP_PX}px`,
                    padding: '0',
                    background: 'transparent',
                    border: 'none',
                    color: '#fd7000',
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    fontSize: `${TLE_TOGGLE_FONT_SIZE_REM}rem`,
                    fontWeight: 600,
                    textAlign: 'left',
                }}
            >
                {isTleOpen ? 'TLE -' : 'TLE +'}
            </button>

            {isTleOpen && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: `${TLE_SECTION_MARGIN_TOP_PX}px` }}>
                    <InfoRow label="Object ID" value={satellite.id} />
                    <InfoRow label="Classification" value={satellite.classification} />
                    <InfoRow label="Inclination" value={`${satellite.inclination.toFixed(4)}°`} />
                    <InfoRow label="Eccentricity" value={satellite.eccentricity.toFixed(7)} />
                    <InfoRow label="Mean Motion" value={`${satellite.meanMotion.toFixed(8)} rev/day`} />
                    <InfoRow label="RAAN" value={`${satellite.raan.toFixed(4)}°`} />
                    <InfoRow label="Arg of Perigee" value={`${satellite.argPericenter.toFixed(4)}°`} />
                    <InfoRow label="Mean Anomaly" value={`${satellite.meanAnomaly.toFixed(4)}°`} />
                    <InfoRow label="Epoch" value={new Date(satellite.epoch).toUTCString()} />
                </div>
            )}
        </div>
    );
};

const InfoRow: React.FC<{ label: string; value: string }> = ({ label, value }) => (
    <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        fontSize: '0.9rem',
        padding: '6px 0',
        borderBottom: '1px solid rgba(255, 255, 255, 0.05)'
    }}>
        <span style={{ color: '#999', fontWeight: '500' }}>{label}:</span>
        <span style={{ color: '#e0e0e0', fontFamily: "'Courier New', monospace" }}>{value}</span>
    </div>
);

export default SatelliteInfo;
