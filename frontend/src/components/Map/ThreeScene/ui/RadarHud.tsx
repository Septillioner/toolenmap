import React from 'react';
import { CONFIG } from '../../../../config';
import type { RadarNearbySatellite } from '../hooks/useRadar';
import ToolHud from '../tools/ToolHud';
import type { NextPassHint } from '../../../../utils/nextPass';
import {
    DROPUP,
    HUD_COLORS,
    HUD_FONT,
    TOOL_HUD,
} from './toolbarStyles';
import {
    HUD_FOCUSABLE_CLASS,
    PASS_NOW_LABEL,
    formatRangeKm,
    locationButtonLabel,
    toolHudActionButtonStyle,
    toolHudMetricsStyle,
    toolHudRowButtonStyle,
    type LocationStatus,
} from './toolHudChrome';

export type { LocationStatus };

const HINT_NO_ORIGIN = 'Focus a satellite or click Earth';
const HINT_NONE_IN_RANGE = 'No satellites in range';
const TITLE_LABEL = 'Radar';

interface RadarHudProps {
    originLabel: string | null;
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

const RadarHud: React.FC<RadarHudProps> = ({
    originLabel,
    nearby,
    selectedNoradId,
    onNearbyClick,
    onUseMyLocation,
    locationStatus,
    passHint,
    onPassHintClick,
}) => {
    const rangeLabel = `${CONFIG.RADAR.RANGE_KM} km`;
    const hint = originLabel ? HINT_NONE_IN_RANGE : HINT_NO_ORIGIN;
    const visibleNearby = nearby.slice(0, TOOL_HUD.VISIBLE_ROWS);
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
                style={{
                    fontSize: `${TOOL_HUD.ROW_SIZE_PX}px`,
                    color: originLabel ? HUD_COLORS.TEXT : HUD_COLORS.TEXT_MUTED,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                    fontVariantNumeric: 'tabular-nums',
                }}
            >
                {originLabel ?? hint}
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
                style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: `${DROPUP.GAP_PX}px`,
                    minHeight: 0,
                    overflowY: 'auto',
                }}
            >
                {originLabel && nearby.length === 0 && (
                    <div style={{ fontSize: `${TOOL_HUD.MUTED_SIZE_PX}px`, color: HUD_COLORS.TEXT_MUTED }}>
                        {HINT_NONE_IN_RANGE}
                    </div>
                )}

                {visibleNearby.map((entry) => {
                    const isSelected = entry.noradId === selectedNoradId;
                    return (
                        <button
                            key={entry.noradId}
                            type="button"
                            className={HUD_FOCUSABLE_CLASS}
                            onClick={() => onNearbyClick(entry.noradId)}
                            style={toolHudRowButtonStyle(isSelected)}
                        >
                            <span
                                style={{
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                    maxWidth: `${TOOL_HUD.NAME_MAX_WIDTH_PX}px`,
                                }}
                            >
                                {entry.name}
                            </span>
                            <span style={toolHudMetricsStyle}>
                                {formatRangeKm(entry.distanceKm)}
                            </span>
                        </button>
                    );
                })}
            </div>
        </ToolHud>
    );
};

export default RadarHud;
