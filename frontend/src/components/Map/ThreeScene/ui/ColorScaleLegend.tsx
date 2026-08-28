import React from 'react';
import type { SatelliteColorScaleMode } from '../../../../types/satellite';
import {
    getColorScaleLegendModel,
    getGroupColorScaleLegendModel,
    type ColorScaleLegendRow,
} from '../satellitePointColor';
import { DROPUP, HUD_COLORS, HUD_FONT, HUD_LEGEND, hudPanelMaxWidthCss, hudStripStyle } from './toolbarStyles';

interface ColorScaleLegendProps {
    colorMode: SatelliteColorScaleMode;
    compact?: boolean;
    embedded?: boolean;
    groupRows?: ColorScaleLegendRow[];
}

const MARKER_COLOR = 'rgba(255, 255, 255, 0.9)';
const TICK_FIRST_INDEX = 0;
const TICK_LAST_OFFSET = 1;

const tickTextAlign = (index: number, count: number): React.CSSProperties['textAlign'] => {
    if (index <= TICK_FIRST_INDEX) {
        return 'left';
    }
    if (index >= count - TICK_LAST_OFFSET) {
        return 'right';
    }
    return 'center';
};

const ColorScaleLegend: React.FC<ColorScaleLegendProps> = ({
    colorMode,
    compact = false,
    embedded = false,
    groupRows,
}) => {
    // Group mode has no gradient scale; its rows are the whole legend, so keep them in compact state too.
    const isGroupLegend = colorMode === 'group';
    const legend = isGroupLegend
        ? getGroupColorScaleLegendModel(groupRows ?? [])
        : getColorScaleLegendModel(colorMode);
    const showBar = legend.gradientCss !== '';
    const showRows = (isGroupLegend || !compact) && legend.rows.length > 0;
    const barHeightPx = compact ? HUD_LEGEND.BAR_HEIGHT_COMPACT_PX : HUD_LEGEND.BAR_HEIGHT_EXPANDED_PX;
    const legendWidthPx = showRows ? HUD_LEGEND.WIDTH_ALTITUDE_PX : HUD_LEGEND.WIDTH_COMPACT_PX;
    const shellStyle = embedded
        ? {
            display: 'flex' as const,
            flexDirection: 'column' as const,
            alignItems: 'stretch' as const,
            width: '100%',
            boxSizing: 'border-box' as const,
            gap: `${DROPUP.GAP_PX}px`,
            padding: `${DROPUP.PADDING_PX + 2}px ${DROPUP.PADDING_PX + 6}px`,
            color: HUD_COLORS.TEXT,
            pointerEvents: 'none' as const,
            flexShrink: 0,
            borderTop: `1px solid ${HUD_COLORS.BORDER_MUTED}`,
        }
        : {
            ...hudStripStyle(true),
            flexDirection: 'column' as const,
            alignItems: 'stretch' as const,
            width: `${legendWidthPx}px`,
            maxWidth: hudPanelMaxWidthCss(legendWidthPx),
            boxSizing: 'border-box' as const,
            gap: `${DROPUP.GAP_PX}px`,
            padding: `${DROPUP.PADDING_PX + 2}px ${DROPUP.PADDING_PX + 6}px`,
            color: HUD_COLORS.TEXT,
            pointerEvents: 'none' as const,
            flexShrink: 0,
        };

    return (
        <div
            role="img"
            aria-label={legend.title}
            style={shellStyle}
        >
            <span
                style={{
                    fontSize: `${HUD_LEGEND.TITLE_SIZE_PX}px`,
                    textTransform: 'uppercase',
                    letterSpacing: '1px',
                    color: HUD_COLORS.TEXT_MUTED,
                }}
            >
                {legend.title}
            </span>
            {showBar && (
                <div
                    aria-hidden
                    style={{
                        position: 'relative',
                        height: `${barHeightPx}px`,
                    }}
                >
                    <div
                        style={{
                            height: `${barHeightPx}px`,
                            borderRadius: `${HUD_LEGEND.BAR_RADIUS_PX}px`,
                            background: legend.gradientCss,
                            border: `1px solid ${HUD_COLORS.BORDER_MUTED}`,
                        }}
                    />
                    {legend.markers.map((marker) => {
                        if (!Number.isFinite(marker.fraction)) {
                            return null;
                        }
                        return (
                            <span
                                key={`marker-${marker.fraction}-${marker.label}`}
                                title={marker.label}
                                style={{
                                    position: 'absolute',
                                    left: `${marker.fraction * 100}%`,
                                    top: 0,
                                    width: `${HUD_LEGEND.MARKER_WIDTH_PX}px`,
                                    height: `${barHeightPx}px`,
                                    background: MARKER_COLOR,
                                    transform: 'translateX(-50%)',
                                    borderRadius: `${HUD_LEGEND.MARKER_WIDTH_PX}px`,
                                }}
                            />
                        );
                    })}
                </div>
            )}
            {legend.ticks.length > 0 && (
                <div
                    aria-hidden
                    style={{
                        display: 'flex',
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        width: '100%',
                    }}
                >
                    {legend.ticks.map((tick, index) => (
                        <span
                            key={`${tick.fraction}-${tick.label}`}
                            style={{
                                flex: 1,
                                textAlign: tickTextAlign(index, legend.ticks.length),
                                fontSize: `${HUD_LEGEND.TICK_SIZE_PX}px`,
                                color: HUD_COLORS.TEXT_MUTED,
                                fontVariantNumeric: 'tabular-nums',
                                fontFamily: HUD_FONT.NUMERIC,
                                whiteSpace: 'nowrap',
                            }}
                        >
                            {tick.label}
                        </span>
                    ))}
                </div>
            )}
            {showRows && legend.rows.map((row) => (
                <div
                    key={row.groupId ?? row.label}
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: `${DROPUP.GAP_PX}px`,
                        fontSize: `${HUD_LEGEND.ROW_SIZE_PX}px`,
                    }}
                >
                    <span
                        aria-hidden
                        style={{
                            width: `${HUD_LEGEND.SWATCH_SIZE_PX}px`,
                            height: `${HUD_LEGEND.SWATCH_SIZE_PX}px`,
                            borderRadius: `${HUD_LEGEND.SWATCH_RADIUS_PX}px`,
                            background: row.swatchCss,
                            flexShrink: 0,
                        }}
                    />
                    <span style={{ minWidth: `${HUD_LEGEND.LABEL_MIN_WIDTH_PX}px`, fontWeight: 600 }}>
                        {row.label}
                    </span>
                    <span
                        style={{
                            color: HUD_COLORS.TEXT_MUTED,
                            marginLeft: 'auto',
                            whiteSpace: 'nowrap',
                            fontVariantNumeric: 'tabular-nums',
                            fontFamily: HUD_FONT.NUMERIC,
                        }}
                    >
                        {row.range}
                    </span>
                </div>
            ))}
        </div>
    );
};

export default ColorScaleLegend;
