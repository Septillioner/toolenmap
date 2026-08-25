import React from 'react';
import { CONFIG } from '../../../../config';
import type { RadarNearbySatellite } from '../hooks/useRadar';
import { DROPUP, HUD_COLORS, TOOLBAR, hudStripStyle } from './toolbarStyles';

const PANEL_WIDTH_PX = 220;
const PANEL_MAX_HEIGHT_PX = 240;
const TITLE_SIZE_PX = 10;
const ROW_FONT_SIZE_PX = 12;
const DISTANCE_SIZE_PX = 11;
const MUTED_SIZE_PX = 11;
const DISTANCE_DECIMAL_THRESHOLD_KM = 10;
const HINT_NO_ORIGIN = 'Focus a satellite or click Earth';
const HINT_NONE_IN_RANGE = 'No satellites in range';
const TITLE_LABEL = 'Radar';
const MUTED_COLOR = '#888';
const DISTANCE_COLOR = HUD_COLORS.ACCENT;
const NAME_MAX_WIDTH_PX = 140;

interface RadarHudProps {
    originLabel: string | null;
    nearby: RadarNearbySatellite[];
}

const formatDistanceKm = (distanceKm: number): string => {
    if (distanceKm < DISTANCE_DECIMAL_THRESHOLD_KM) {
        return `${distanceKm.toFixed(1)} km`;
    }
    return `${Math.round(distanceKm)} km`;
};

const RadarHud: React.FC<RadarHudProps> = ({ originLabel, nearby }) => {
    const rangeLabel = `${CONFIG.RADAR.RANGE_KM} km`;
    const hint = originLabel ? HINT_NONE_IN_RANGE : HINT_NO_ORIGIN;

    return (
        <aside
            aria-label={TITLE_LABEL}
            style={{
                ...hudStripStyle(true),
                position: 'absolute',
                left: `${TOOLBAR.LEFT_OFFSET}px`,
                bottom: `${TOOLBAR.BOTTOM_OFFSET + TOOLBAR.BUTTON_SIZE + TOOLBAR.STRIP_PADDING * 2 + DROPUP.OFFSET_PX}px`,
                zIndex: TOOLBAR.Z_INDEX,
                width: `${PANEL_WIDTH_PX}px`,
                maxHeight: `${PANEL_MAX_HEIGHT_PX}px`,
                flexDirection: 'column',
                alignItems: 'stretch',
                gap: `${DROPUP.GAP_PX}px`,
                padding: `${DROPUP.PADDING_PX + 4}px ${DROPUP.PADDING_PX + 8}px`,
                pointerEvents: 'none',
                color: HUD_COLORS.TEXT,
                fontFamily: 'system-ui, sans-serif',
            }}
        >
            <div
                style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'baseline',
                    gap: `${DROPUP.GAP_PX}px`,
                }}
            >
                <span
                    style={{
                        fontSize: `${TITLE_SIZE_PX}px`,
                        textTransform: 'uppercase',
                        letterSpacing: '1px',
                        color: MUTED_COLOR,
                    }}
                >
                    {TITLE_LABEL}
                </span>
                <span style={{ fontSize: `${MUTED_SIZE_PX}px`, color: MUTED_COLOR }}>
                    {rangeLabel}
                </span>
            </div>

            <div
                style={{
                    fontSize: `${ROW_FONT_SIZE_PX}px`,
                    color: originLabel ? HUD_COLORS.TEXT : MUTED_COLOR,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                }}
            >
                {originLabel ?? hint}
            </div>

            {originLabel && nearby.length === 0 && (
                <div style={{ fontSize: `${MUTED_SIZE_PX}px`, color: MUTED_COLOR }}>
                    {HINT_NONE_IN_RANGE}
                </div>
            )}

            {nearby.map((entry) => (
                <div
                    key={entry.noradId}
                    style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'baseline',
                        gap: `${DROPUP.GAP_PX}px`,
                        fontSize: `${ROW_FONT_SIZE_PX}px`,
                    }}
                >
                    <span
                        style={{
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                            maxWidth: `${NAME_MAX_WIDTH_PX}px`,
                        }}
                    >
                        {entry.name}
                    </span>
                    <span
                        style={{
                            fontSize: `${DISTANCE_SIZE_PX}px`,
                            color: DISTANCE_COLOR,
                            fontVariantNumeric: 'tabular-nums',
                            whiteSpace: 'nowrap',
                            flexShrink: 0,
                        }}
                    >
                        {formatDistanceKm(entry.distanceKm)}
                    </span>
                </div>
            ))}
        </aside>
    );
};

export default RadarHud;
