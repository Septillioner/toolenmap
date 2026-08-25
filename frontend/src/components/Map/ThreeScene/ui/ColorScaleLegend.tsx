import React from 'react';
import type { SatelliteColorScaleMode } from '../../../../types/satellite';
import { getColorScaleLegendModel } from '../satellitePointColor';
import { DROPUP, HUD_COLORS, hudStripStyle } from './toolbarStyles';

interface ColorScaleLegendProps {
    colorMode: SatelliteColorScaleMode;
}

const LEGEND_WIDTH_INCLINATION_PX = 168;
const LEGEND_WIDTH_ALTITUDE_PX = 200;
const BAR_HEIGHT_PX = 8;
const BAR_RADIUS_PX = 4;
const MARKER_WIDTH_PX = 2;
const TITLE_SIZE_PX = 10;
const TICK_SIZE_PX = 9;
const ROW_SIZE_PX = 10;
const SWATCH_SIZE_PX = 8;
const SWATCH_RADIUS_PX = 2;
const LABEL_MIN_WIDTH_PX = 28;
const TICK_ROW_HEIGHT_PX = 12;
const MUTED_COLOR = '#888';
const MARKER_COLOR = 'rgba(255, 255, 255, 0.9)';
const TICK_ALIGN_START = 0;
const TICK_ALIGN_END = 1;

const tickTransform = (fraction: number): string => {
    if (fraction <= TICK_ALIGN_START) {
        return 'none';
    }
    if (fraction >= TICK_ALIGN_END) {
        return 'translateX(-100%)';
    }
    return 'translateX(-50%)';
};

const ColorScaleLegend: React.FC<ColorScaleLegendProps> = ({ colorMode }) => {
    const legend = getColorScaleLegendModel(colorMode);
    const legendWidthPx = legend.rows.length > 0 ? LEGEND_WIDTH_ALTITUDE_PX : LEGEND_WIDTH_INCLINATION_PX;

    return (
        <div
            role="img"
            aria-label={legend.title}
            style={{
                ...hudStripStyle(true),
                flexDirection: 'column',
                alignItems: 'stretch',
                width: `${legendWidthPx}px`,
                gap: `${DROPUP.GAP_PX}px`,
                padding: `${DROPUP.PADDING_PX + 2}px ${DROPUP.PADDING_PX + 6}px`,
                color: HUD_COLORS.TEXT,
                fontFamily: 'system-ui, sans-serif',
                pointerEvents: 'none',
                flexShrink: 0,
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
                {legend.title}
            </span>
            <div
                aria-hidden
                style={{
                    position: 'relative',
                    height: `${BAR_HEIGHT_PX}px`,
                }}
            >
                <div
                    style={{
                        height: `${BAR_HEIGHT_PX}px`,
                        borderRadius: `${BAR_RADIUS_PX}px`,
                        background: legend.gradientCss,
                        border: `1px solid ${HUD_COLORS.BORDER_MUTED}`,
                    }}
                />
                {legend.markers.map((marker) => (
                    <span
                        key={`marker-${marker.fraction}-${marker.label}`}
                        title={marker.label}
                        style={{
                            position: 'absolute',
                            left: `${marker.fraction * 100}%`,
                            top: 0,
                            width: `${MARKER_WIDTH_PX}px`,
                            height: `${BAR_HEIGHT_PX}px`,
                            background: MARKER_COLOR,
                            transform: 'translateX(-50%)',
                            borderRadius: `${MARKER_WIDTH_PX}px`,
                        }}
                    />
                ))}
            </div>
            {legend.ticks.length > 0 && (
                <div
                    aria-hidden
                    style={{
                        position: 'relative',
                        height: `${TICK_ROW_HEIGHT_PX}px`,
                    }}
                >
                    {legend.ticks.map((tick) => (
                        <span
                            key={`${tick.fraction}-${tick.label}`}
                            style={{
                                position: 'absolute',
                                left: `${tick.fraction * 100}%`,
                                transform: tickTransform(tick.fraction),
                                fontSize: `${TICK_SIZE_PX}px`,
                                color: MUTED_COLOR,
                                whiteSpace: 'nowrap',
                            }}
                        >
                            {tick.label}
                        </span>
                    ))}
                </div>
            )}
            {legend.rows.map((row) => (
                <div
                    key={row.label}
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: `${DROPUP.GAP_PX}px`,
                        fontSize: `${ROW_SIZE_PX}px`,
                    }}
                >
                    <span
                        aria-hidden
                        style={{
                            width: `${SWATCH_SIZE_PX}px`,
                            height: `${SWATCH_SIZE_PX}px`,
                            borderRadius: `${SWATCH_RADIUS_PX}px`,
                            background: row.swatchCss,
                            flexShrink: 0,
                        }}
                    />
                    <span style={{ minWidth: `${LABEL_MIN_WIDTH_PX}px`, fontWeight: 600 }}>
                        {row.label}
                    </span>
                    <span style={{ color: MUTED_COLOR, marginLeft: 'auto', whiteSpace: 'nowrap' }}>
                        {row.range}
                    </span>
                </div>
            ))}
        </div>
    );
};

export default ColorScaleLegend;
