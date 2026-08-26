import React from 'react';
import { CONFIG } from '../../../../config';
import type { RadarNearbySatellite, RadarSatLocation } from '../hooks/useRadar';
import { useHudLayout } from '../hooks/useHudLayout';
import type { ObserverLocation, ToolOrigin } from '../tools/types';
import ToolHud from '../tools/ToolHud';
import type { NextPassHint } from '../../../../utils/nextPass';
import { formatObserverCoordinates } from '../../../../utils/observerLocation';
import {
    HUD_COLORS,
    HUD_FONT,
    TOOL_HUD,
    toolHudTableMaxHeightPx,
} from './toolbarStyles';
import {
    HUD_FOCUSABLE_CLASS,
    PASS_NOW_LABEL,
    formatLookDegrees,
    formatRangeKmCompact,
    locationButtonLabel,
    toolHudActionButtonStyle,
    toolHudRowButtonStyle,
    toolHudTableHeaderStyle,
    toolHudTableNameStyle,
    toolHudTableNumberStyle,
    toolHudTableRowStyle,
    type LocationStatus,
} from './toolHudChrome';

export type { LocationStatus };

const HINT_NO_ORIGIN = 'Press Home or Set radar target';
const HINT_NONE_IN_RANGE = 'No satellites in range';
const TITLE_LABEL = 'Radar';
const RANGE_COUNT_SEPARATOR = ' · ';
const HINT_LIST_CAPPED_PREFIX = 'Closest';
const COLUMN_NAME_LABEL = 'Name';
const COLUMN_AZIMUTH_LABEL = 'Az';
const COLUMN_ELEVATION_LABEL = 'El';
const COLUMN_RANGE_LABEL = 'km';
const EMPTY_CELL = '\u2014';
const LOCATION_LINE_PREFIX = 'Radar Center:';
const EARTH_KIND_LABEL = 'Earth';
const SATELLITE_KIND_LABEL = 'Satellite';
const KIND_VALUE_SEPARATOR = ' - ';
const SAT_NAME_COORD_SEPARATOR = ' ';

interface RadarHudProps {
    radarTarget: ToolOrigin | null;
    satLocation: RadarSatLocation | null;
    nearby: RadarNearbySatellite[];
    selectedNoradId: number | null;
    onNearbyClick: (noradId: number) => void;
    onUseMyLocation: () => void;
    locationStatus: LocationStatus;
    passHint: NextPassHint | null;
    onPassHintClick: (noradId: number) => void;
}

const PASS_ELEVATION_DECIMALS = 0;

const formatPassUntil = (hint: NextPassHint): string => {
    if (hint.isVisible) {
        if (hint.elevationDeg != null && Number.isFinite(hint.elevationDeg)) {
            return `${PASS_NOW_LABEL} · ${hint.elevationDeg.toFixed(PASS_ELEVATION_DECIMALS)}°`;
        }
        return PASS_NOW_LABEL;
    }
    const totalMinutes = hint.minutesUntil;
    if (totalMinutes < 1) {
        return PASS_NOW_LABEL;
    }
    if (totalMinutes < 60) {
        return `in ${totalMinutes}m`;
    }
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    if (minutes === 0) {
        return `in ${hours}h`;
    }
    return `in ${hours}h ${minutes}m`;
};

const formatEarthCenterLine = (location: ObserverLocation): string =>
    `${LOCATION_LINE_PREFIX} ${EARTH_KIND_LABEL}${KIND_VALUE_SEPARATOR}${formatObserverCoordinates(location.lat, location.lng)}`;

const formatSatellitePosition = (sat: RadarSatLocation | null): string => {
    const coords = sat != null && sat.lat != null && sat.lng != null
        ? formatObserverCoordinates(sat.lat, sat.lng)
        : EMPTY_CELL;
    if (sat?.name) {
        return `${sat.name}${SAT_NAME_COORD_SEPARATOR}${coords}`;
    }
    return coords;
};

const formatSatelliteCenterLine = (sat: RadarSatLocation | null): string =>
    `${LOCATION_LINE_PREFIX} ${SATELLITE_KIND_LABEL}${KIND_VALUE_SEPARATOR}${formatSatellitePosition(sat)}`;

const radarCenterLine = (
    radarTarget: ToolOrigin | null,
    satLocation: RadarSatLocation | null,
): string | null => {
    if (radarTarget?.kind === 'observer') {
        return formatEarthCenterLine(radarTarget);
    }
    if (radarTarget?.kind === 'satellite') {
        return formatSatelliteCenterLine(satLocation);
    }
    return null;
};

const formatLookCell = (degrees: number | null): string => {
    if (degrees == null || !Number.isFinite(degrees)) {
        return EMPTY_CELL;
    }
    return formatLookDegrees(degrees, TOOL_HUD.LOOK_ANGLE_DECIMALS);
};

const RadarHud: React.FC<RadarHudProps> = ({
    radarTarget,
    satLocation,
    nearby,
    selectedNoradId,
    onNearbyClick,
    onUseMyLocation,
    locationStatus,
    passHint,
    onPassHintClick,
}) => {
    const { isCompact } = useHudLayout();
    const hasRadarOrigin = radarTarget != null;
    const listedCount = nearby.length;
    const rangeLabel = hasRadarOrigin
        ? `${listedCount}${RANGE_COUNT_SEPARATOR}${CONFIG.RADAR.RANGE_KM} km`
        : `${CONFIG.RADAR.RANGE_KM} km`;
    const locationLine = radarCenterLine(radarTarget, satLocation);
    const isListCapped = listedCount >= CONFIG.RADAR.MAX_RESULTS;
    const isLocating = locationStatus === 'pending';
    const passTitle = passHint
        ? new Date(passHint.aosMs).toUTCString()
        : undefined;
    const passAosClock = passHint
        ? new Date(passHint.aosMs).toISOString().slice(11, 16)
        : '';

    return (
        <ToolHud title={TITLE_LABEL} meta={rangeLabel}>
            <div
                title={locationLine ?? HINT_NO_ORIGIN}
                style={{
                    fontSize: `${TOOL_HUD.MUTED_SIZE_PX}px`,
                    color: hasRadarOrigin ? HUD_COLORS.TEXT : HUD_COLORS.TEXT_MUTED,
                    overflow: 'hidden',
                    flexShrink: 0,
                    fontVariantNumeric: 'tabular-nums',
                    fontFamily: HUD_FONT.NUMERIC,
                    lineHeight: 1.35,
                }}
            >
                {locationLine ?? HINT_NO_ORIGIN}
            </div>

            <button
                type="button"
                className={HUD_FOCUSABLE_CLASS}
                onClick={onUseMyLocation}
                disabled={isLocating}
                style={toolHudActionButtonStyle(isLocating)}
            >
                {locationButtonLabel(locationStatus)}
            </button>

            {passHint && (
                <button
                    type="button"
                    className={HUD_FOCUSABLE_CLASS}
                    onClick={() => onPassHintClick(passHint.noradId)}
                    title={passTitle}
                    style={{
                        ...toolHudRowButtonStyle(false),
                        fontSize: `${TOOL_HUD.MUTED_SIZE_PX}px`,
                        color: HUD_COLORS.TEXT_MUTED,
                        fontVariantNumeric: 'tabular-nums',
                        fontFamily: HUD_FONT.NUMERIC,
                        flexShrink: 0,
                    }}
                >
                    <span
                        style={{
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                        }}
                    >
                        {passHint.displayName}
                        {passHint.isVisible ? '' : ` ${passAosClock} UTC`}
                    </span>
                    <span style={{ color: HUD_COLORS.ACCENT, flexShrink: 0, whiteSpace: 'nowrap' }}>
                        {formatPassUntil(passHint)}
                    </span>
                </button>
            )}

            <div
                role="table"
                aria-label={TITLE_LABEL}
                style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: `${TOOL_HUD.TABLE_ROW_GAP_PX}px`,
                    minHeight: 0,
                    maxHeight: `${toolHudTableMaxHeightPx(isCompact)}px`,
                    overflowY: 'auto',
                }}
            >
                {hasRadarOrigin && nearby.length === 0 && (
                    <div style={{ fontSize: `${TOOL_HUD.MUTED_SIZE_PX}px`, color: HUD_COLORS.TEXT_MUTED }}>
                        {HINT_NONE_IN_RANGE}
                    </div>
                )}

                {listedCount > 0 && (
                    <div role="row" style={toolHudTableHeaderStyle}>
                        <span role="columnheader" style={{ fontFamily: HUD_FONT.FAMILY }}>
                            {COLUMN_NAME_LABEL}
                        </span>
                        <span role="columnheader" style={{ textAlign: 'right' }}>
                            {COLUMN_AZIMUTH_LABEL}
                        </span>
                        <span role="columnheader" style={{ textAlign: 'right' }}>
                            {COLUMN_ELEVATION_LABEL}
                        </span>
                        <span role="columnheader" style={{ textAlign: 'right' }}>
                            {COLUMN_RANGE_LABEL}
                        </span>
                    </div>
                )}

                {nearby.map((entry) => {
                    const isSelected = entry.noradId === selectedNoradId;
                    const hasAzimuth = entry.azimuthDeg != null && Number.isFinite(entry.azimuthDeg);
                    const hasElevation = entry.elevationDeg != null && Number.isFinite(entry.elevationDeg);
                    return (
                        <button
                            key={entry.noradId}
                            type="button"
                            role="row"
                            className={HUD_FOCUSABLE_CLASS}
                            onClick={() => onNearbyClick(entry.noradId)}
                            style={toolHudTableRowStyle(isSelected, isCompact)}
                        >
                            <span role="cell" style={toolHudTableNameStyle}>
                                {entry.name}
                            </span>
                            <span
                                role="cell"
                                style={{
                                    ...toolHudTableNumberStyle,
                                    color: hasAzimuth ? HUD_COLORS.ACCENT : HUD_COLORS.TEXT_MUTED,
                                }}
                            >
                                {formatLookCell(entry.azimuthDeg)}
                            </span>
                            <span
                                role="cell"
                                style={{
                                    ...toolHudTableNumberStyle,
                                    color: hasElevation ? HUD_COLORS.ACCENT : HUD_COLORS.TEXT_MUTED,
                                }}
                            >
                                {formatLookCell(entry.elevationDeg)}
                            </span>
                            <span role="cell" style={toolHudTableNumberStyle}>
                                {formatRangeKmCompact(entry.distanceKm)}
                            </span>
                        </button>
                    );
                })}

                {isListCapped && (
                    <div style={{ fontSize: `${TOOL_HUD.MUTED_SIZE_PX}px`, color: HUD_COLORS.TEXT_MUTED }}>
                        {`${HINT_LIST_CAPPED_PREFIX} ${CONFIG.RADAR.MAX_RESULTS}`}
                    </div>
                )}
            </div>
        </ToolHud>
    );
};

export default RadarHud;
