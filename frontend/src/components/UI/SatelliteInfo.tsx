import React, { useEffect, useState } from 'react';
import type { Satellite, SatelliteLiveTrack } from '../../types/satellite';
import { MINUTES_PER_DAY } from '../../utils/orbit';
import {
    CELESTRAK_GROUP_ALL,
    SATELLITE_GROUP_CELESTRAK_NAMES,
    type SatelliteGroupId,
} from '../../types/earth';
import {
    DROPUP,
    HUD_COLORS,
    HUD_FONT,
    HUD_INFO,
    HUD_MOBILE,
    HUD_STACK,
    TOOLBAR,
    hudOffsetLeftCss,
    hudOffsetTopCss,
    hudPanelMaxHeightCss,
    hudPanelMaxWidthCss,
    hudStripStyle,
} from '../Map/ThreeScene/ui/toolbarStyles';
import { useHudLayout } from '../Map/ThreeScene/hooks/useHudLayout';

const CELESTRAK_GROUP_STARLINK = SATELLITE_GROUP_CELESTRAK_NAMES.starlink;
const CELESTRAK_GROUP_STATIONS = SATELLITE_GROUP_CELESTRAK_NAMES.iss;
const CELESTRAK_GROUP_GPS = SATELLITE_GROUP_CELESTRAK_NAMES.gps;
const CELESTRAK_GROUP_NOAA = SATELLITE_GROUP_CELESTRAK_NAMES.noaa;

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
const COPY_VIEW_LABEL = 'Copy view';
const COPIED_VIEW_LABEL = 'Copied';
const COPY_VIEW_FAILED_LABEL = 'Copy failed';
const FOCUS_ACTION_LABEL = 'Focus';
const SET_RADAR_TARGET_LABEL = 'Set radar target';
const COPY_FEEDBACK_MS = 2000;
const SHOW_IN_GROUP_BUTTON_MARGIN_TOP_PX = 10;
const SHOW_IN_GROUP_BUTTON_FONT_SIZE_PX = HUD_FONT.BODY_SIZE_PX;
const ACTIONS_MARGIN_TOP_PX = 10;
const ACTION_BUTTON_PADDING_Y_PX = DROPUP.GAP_PX + 2;
const ACTION_BUTTON_PADDING_X_PX = DROPUP.BUTTON_PADDING_X_PX + 4;
const ACTION_BUTTON_FONT_SIZE_PX = HUD_FONT.BODY_SIZE_PX;
const ACTIONS_GAP_PX = DROPUP.GAP_PX;
const TLE_TOGGLE_MARGIN_TOP_PX = 10;
const TLE_TOGGLE_FONT_SIZE_PX = HUD_FONT.BODY_SIZE_PX;
const TLE_SECTION_MARGIN_TOP_PX = 8;
const HEADER_GAP_PX = 10;
const PRIMARY_GAP_PX = 4;
const SECONDARY_GAP_PX = 4;
const CLOSE_OPACITY = 0.6;
const HUD_FOCUSABLE_CLASS = 'hud-focusable';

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
    viewHref?: string;
    onFocus?: () => void;
    onSetRadarTarget?: (noradId: number) => void;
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
    viewHref,
    onFocus,
    onSetRadarTarget,
}) => {
    const { isCompact } = useHudLayout();
    const [isTleOpen, setIsTleOpen] = useState(false);
    const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle');

    useEffect(() => {
        setIsTleOpen(false);
        setCopyStatus('idle');
    }, [satellite?.noradId]);

    useEffect(() => {
        if (copyStatus === 'idle') {
            return;
        }
        const timeoutId = window.setTimeout(() => {
            setCopyStatus('idle');
        }, COPY_FEEDBACK_MS);
        return () => {
            window.clearTimeout(timeoutId);
        };
    }, [copyStatus]);

    if (!satellite) return null;

    const resolvedGroupId = resolveSatelliteGroupId(satellite);
    const canShowInGroup = Boolean(resolvedGroupId && onShowInGroup);
    const canFocus = Boolean(onFocus) && isInVisibleGroup;
    const canSetRadarTarget = Boolean(onSetRadarTarget);
    const infoMaxHeight = isCompact
        ? hudPanelMaxHeightCss(HUD_INFO.MAX_HEIGHT_DESKTOP_PX, {
            isCompact: true,
            maxVh: HUD_INFO.MAX_HEIGHT_VH,
        })
        : `${HUD_INFO.MAX_HEIGHT_DESKTOP_PX}px`;

    return (
        <div style={{
            ...hudStripStyle(true, isCompact),
            position: 'absolute',
            top: hudOffsetTopCss(HUD_INFO.TOP_PX),
            left: hudOffsetLeftCss(TOOLBAR.LEFT_OFFSET),
            flexDirection: 'column',
            alignItems: 'stretch',
            padding: `${HUD_INFO.PADDING_PX}px`,
            width: hudPanelMaxWidthCss(HUD_INFO.MAX_WIDTH_PX),
            maxWidth: hudPanelMaxWidthCss(HUD_INFO.MAX_WIDTH_PX),
            maxHeight: infoMaxHeight,
            overflowY: 'auto',
            zIndex: HUD_STACK.INFO_Z_INDEX,
            color: HUD_COLORS.TEXT,
            pointerEvents: 'auto',
            touchAction: 'manipulation',
            boxSizing: 'border-box',
        }}>
            <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                marginBottom: `${HEADER_GAP_PX}px`,
                borderBottom: `1px solid ${HUD_COLORS.BORDER_MUTED}`,
                paddingBottom: `${DROPUP.PADDING_PX + 4}px`,
            }}>
                <div>
                    <h3 style={{
                        margin: 0,
                        fontSize: `${HUD_INFO.HEADER_SIZE_PX}px`,
                        fontWeight: 600,
                        color: HUD_COLORS.ACCENT,
                        marginBottom: `${PRIMARY_GAP_PX}px`,
                    }}>
                        {satellite.name}
                    </h3>
                    <div style={{
                        fontSize: `${HUD_FONT.BODY_SIZE_PX}px`,
                        color: HUD_COLORS.TEXT_MUTED,
                        fontVariantNumeric: 'tabular-nums',
                        fontFamily: HUD_FONT.NUMERIC,
                    }}>
                        NORAD ID: {satellite.noradId}
                    </div>
                    {!isInVisibleGroup && (
                        <div style={{
                            fontSize: `${HUD_FONT.BODY_SIZE_PX}px`,
                            color: HUD_COLORS.TEXT_MUTED,
                            marginTop: `${DROPUP.GAP_PX * 2}px`,
                            maxWidth: `${HUD_INFO.MIN_WIDTH_PX}px`,
                        }}>
                            Not in the active group set. Orbit is shown from TLE; camera focus skipped.
                            <button
                                type="button"
                                className={HUD_FOCUSABLE_CLASS}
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
                                    padding: `${DROPUP.GAP_PX + 2}px ${DROPUP.BUTTON_PADDING_X_PX + 4}px`,
                                    background: canShowInGroup ? HUD_COLORS.ACCENT_FILL : HUD_COLORS.HEADER_FILL,
                                    border: `1px solid ${canShowInGroup ? HUD_COLORS.ACCENT : HUD_COLORS.BORDER}`,
                                    borderRadius: `${DROPUP.BUTTON_RADIUS_PX}px`,
                                    color: canShowInGroup ? HUD_COLORS.ACCENT : HUD_COLORS.TEXT_DIM,
                                    cursor: canShowInGroup ? 'pointer' : 'not-allowed',
                                    fontSize: `${SHOW_IN_GROUP_BUTTON_FONT_SIZE_PX}px`,
                                    fontFamily: 'inherit',
                                    outline: 'none',
                                }}
                            >
                                {resolvedGroupId ? SHOW_IN_GROUP_LABEL : UNKNOWN_GROUP_LABEL}
                            </button>
                        </div>
                    )}
                </div>
                <button
                    type="button"
                    className={HUD_FOCUSABLE_CLASS}
                    onClick={onClose}
                    aria-label="Close satellite info"
                    style={{
                        background: 'transparent',
                        border: 'none',
                        color: HUD_COLORS.TEXT,
                        fontSize: `${HUD_INFO.CLOSE_SIZE_PX}px`,
                        cursor: 'pointer',
                        padding: '0',
                        lineHeight: '1',
                        opacity: CLOSE_OPACITY,
                        outline: 'none',
                        minWidth: `${HUD_INFO.CLOSE_HIT_PX}px`,
                        minHeight: `${HUD_INFO.CLOSE_HIT_PX}px`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        touchAction: 'manipulation',
                    }}
                    onMouseEnter={(event) => {
                        event.currentTarget.style.opacity = '1';
                    }}
                    onMouseLeave={(event) => {
                        event.currentTarget.style.opacity = String(CLOSE_OPACITY);
                    }}
                >
                    ×
                </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: `${PRIMARY_GAP_PX}px` }}>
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
            </div>

            <div
                style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: `${ACTIONS_GAP_PX}px`,
                    marginTop: `${ACTIONS_MARGIN_TOP_PX}px`,
                }}
            >
                <CardActionButton disabled={!canFocus} onClick={() => onFocus?.()}>
                    {FOCUS_ACTION_LABEL}
                </CardActionButton>
                <CardActionButton
                    disabled={!canSetRadarTarget}
                    onClick={() => onSetRadarTarget?.(satellite.noradId)}
                >
                    {SET_RADAR_TARGET_LABEL}
                </CardActionButton>
            </div>

            <div
                style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: `${SECONDARY_GAP_PX}px`,
                    marginTop: `${DROPUP.GAP_PX * 2}px`,
                    fontSize: `${HUD_FONT.TITLE_SIZE_PX}px`,
                    color: HUD_COLORS.TEXT_MUTED,
                }}
            >
                <SecondaryRow
                    label="Speed"
                    value={
                        liveTrack && liveTrack.speedKmS !== null && Number.isFinite(liveTrack.speedKmS)
                            ? formatSpeedKmS(liveTrack.speedKmS)
                            : MISSING_VALUE
                    }
                />
                <SecondaryRow label="Period" value={formatPeriodMinutes(satellite.meanMotion)} />
                <SecondaryRow label="Epoch age" value={formatEpochAge(satellite.epoch, Date.now())} />
            </div>

            {viewHref && (
                <button
                    type="button"
                    className={HUD_FOCUSABLE_CLASS}
                    onClick={async () => {
                        try {
                            await navigator.clipboard.writeText(viewHref);
                            setCopyStatus('copied');
                        } catch {
                            setCopyStatus('failed');
                        }
                    }}
                    style={{
                        marginTop: `${SHOW_IN_GROUP_BUTTON_MARGIN_TOP_PX}px`,
                        padding: '0',
                        background: 'transparent',
                        border: 'none',
                        color: HUD_COLORS.ACCENT,
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                        fontSize: `${TLE_TOGGLE_FONT_SIZE_PX}px`,
                        fontWeight: 600,
                        textAlign: 'left',
                        outline: 'none',
                    }}
                >
                    {copyStatus === 'copied'
                        ? COPIED_VIEW_LABEL
                        : copyStatus === 'failed'
                            ? COPY_VIEW_FAILED_LABEL
                            : COPY_VIEW_LABEL}
                </button>
            )}

            <button
                type="button"
                className={HUD_FOCUSABLE_CLASS}
                onClick={() => setIsTleOpen((open) => !open)}
                style={{
                    marginTop: `${TLE_TOGGLE_MARGIN_TOP_PX}px`,
                    padding: '0',
                    background: 'transparent',
                    border: 'none',
                    color: HUD_COLORS.ACCENT,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    fontSize: `${TLE_TOGGLE_FONT_SIZE_PX}px`,
                    fontWeight: 600,
                    textAlign: 'left',
                    outline: 'none',
                }}
            >
                {isTleOpen ? 'TLE -' : 'TLE +'}
            </button>

            {isTleOpen && (
                <div style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: `${PRIMARY_GAP_PX}px`,
                    marginTop: `${TLE_SECTION_MARGIN_TOP_PX}px`,
                }}>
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

const CardActionButton: React.FC<{
    disabled: boolean;
    onClick: () => void;
    children: string;
}> = ({ disabled, onClick, children }) => (
    <button
        type="button"
        className={HUD_FOCUSABLE_CLASS}
        disabled={disabled}
        onClick={onClick}
        style={{
            padding: `${ACTION_BUTTON_PADDING_Y_PX}px ${ACTION_BUTTON_PADDING_X_PX}px`,
            background: disabled ? HUD_COLORS.HEADER_FILL : HUD_COLORS.ACCENT_FILL,
            border: `1px solid ${disabled ? HUD_COLORS.BORDER : HUD_COLORS.ACCENT}`,
            borderRadius: `${DROPUP.BUTTON_RADIUS_PX}px`,
            color: disabled ? HUD_COLORS.TEXT_DIM : HUD_COLORS.ACCENT,
            cursor: disabled ? 'not-allowed' : 'pointer',
            fontSize: `${ACTION_BUTTON_FONT_SIZE_PX}px`,
            fontFamily: 'inherit',
            fontWeight: 600,
            outline: 'none',
            whiteSpace: 'nowrap',
            minHeight: `${HUD_MOBILE.MIN_HIT_TARGET_PX}px`,
            touchAction: 'manipulation',
        }}
    >
        {children}
    </button>
);

const numericValueStyle: React.CSSProperties = {
    color: HUD_COLORS.TEXT,
    fontFamily: HUD_FONT.NUMERIC,
    fontVariantNumeric: 'tabular-nums',
};

const InfoRow: React.FC<{ label: string; value: string }> = ({ label, value }) => (
    <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        fontSize: `${HUD_FONT.BODY_SIZE_PX}px`,
        padding: `${PRIMARY_GAP_PX}px 0`,
        borderBottom: `1px solid ${HUD_COLORS.BORDER_MUTED}`,
        gap: `${DROPUP.GAP_PX}px`,
    }}>
        <span style={{ color: HUD_COLORS.TEXT_MUTED, fontWeight: 500 }}>{label}</span>
        <span style={numericValueStyle}>{value}</span>
    </div>
);

const SecondaryRow: React.FC<{ label: string; value: string }> = ({ label, value }) => (
    <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        gap: `${DROPUP.GAP_PX}px`,
    }}>
        <span>{label}</span>
        <span style={{ ...numericValueStyle, color: HUD_COLORS.TEXT_MUTED }}>{value}</span>
    </div>
);

export default SatelliteInfo;
