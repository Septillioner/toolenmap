import React, { useMemo } from 'react';
import type { Transmitter } from '../../../types/transmitter';
import HudSectionHeader from '../../Map/ThreeScene/ui/HudSectionHeader';
import {
    HUD_COLORS,
    HUD_FONT,
    HUD_MOBILE,
    HUD_SURFACE,
} from '../../Map/ThreeScene/ui/toolbarStyles';
import {
    RF_BANDS,
    buildSpectrumMarks,
    isTransmitterActive,
    occupiedBands,
    spectrumFraction,
} from './radioSpectrum';

const HUD_FOCUSABLE_CLASS = 'hud-focusable';
const SECTION_LABEL = 'Radio';
const OPEN_HINT_LABEL = 'Open';
const PERCENT = 100;

const STRIP_HEIGHT_PX = 26;
const STRIP_HEIGHT_COMPACT_PX = 32;
const STRIP_PADDING_PX = 6;
const TICK_WIDTH_PX = 2;
const TICK_INSET_PX = 4;
const TICK_RADIUS_PX = 1;
const INACTIVE_TICK_COLOR = 'rgba(255, 255, 255, 0.28)';
const BAND_DIVIDER_COLOR = 'rgba(255, 255, 255, 0.08)';
const OCCUPIED_BAND_FILL = 'rgba(77, 178, 255, 0.08)';
const BAND_LABEL_SIZE_PX = 9;
const CAPTION_GAP_PX = 4;
const BAND_SEPARATOR = ' \u00B7 ';

const stripBackground = (): React.CSSProperties => ({
    position: 'relative',
    width: '100%',
    borderRadius: `${HUD_SURFACE.SECTION_RADIUS_PX}px`,
    border: `1px solid ${HUD_COLORS.BORDER_MUTED}`,
    background: 'rgba(0, 0, 0, 0.25)',
    overflow: 'hidden',
});

interface RadioSpectrumStripProps {
    transmitters: readonly Transmitter[];
    isCompact: boolean;
    onOpenRadio: () => void;
}

/**
 * Overview shortcut: where the selected satellite sits across the RF bands, on a
 * log axis. It is a summary, not an instrument - the Radio tab holds the numbers.
 */
const RadioSpectrumStrip: React.FC<RadioSpectrumStripProps> = ({
    transmitters,
    isCompact,
    onOpenRadio,
}) => {
    const marks = useMemo(() => buildSpectrumMarks(transmitters), [transmitters]);
    const bands = useMemo(() => occupiedBands(transmitters), [transmitters]);
    const activeCount = useMemo(
        () => transmitters.filter(isTransmitterActive).length,
        [transmitters],
    );

    if (marks.length === 0) {
        return null;
    }

    const bandNames = bands.map((band) => band.label).join(BAND_SEPARATOR);
    const caption = `${bandNames} \u2014 ${activeCount} active of ${transmitters.length}`;
    const stripHeightPx = isCompact ? STRIP_HEIGHT_COMPACT_PX : STRIP_HEIGHT_PX;

    return (
        <section>
            <HudSectionHeader
                label={SECTION_LABEL}
                trailing={
                    <span
                        style={{
                            color: HUD_COLORS.ACCENT,
                            fontFamily: HUD_FONT.FAMILY,
                            fontSize: `${BAND_LABEL_SIZE_PX}px`,
                            letterSpacing: '0.08em',
                            textTransform: 'uppercase',
                        }}
                    >
                        {OPEN_HINT_LABEL}
                    </span>
                }
            />
            <button
                type="button"
                className={HUD_FOCUSABLE_CLASS}
                onClick={onOpenRadio}
                aria-label={`Radio spectrum: ${caption}. Open the Radio tab.`}
                style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: `${CAPTION_GAP_PX}px`,
                    width: '100%',
                    minHeight: isCompact ? `${HUD_MOBILE.MIN_HIT_TARGET_PX}px` : undefined,
                    padding: `${STRIP_PADDING_PX}px`,
                    background: 'transparent',
                    border: 'none',
                    borderRadius: `${HUD_SURFACE.SECTION_RADIUS_PX}px`,
                    cursor: 'pointer',
                    outline: 'none',
                    textAlign: 'left',
                    touchAction: 'manipulation',
                }}
            >
                <div style={{ ...stripBackground(), height: `${stripHeightPx}px` }}>
                    {bands.map((band) => (
                        <div
                            key={`fill-${band.id}`}
                            aria-hidden
                            style={{
                                position: 'absolute',
                                left: `${spectrumFraction(band.startHz) * PERCENT}%`,
                                width: `${
                                    (spectrumFraction(band.endHz)
                                        - spectrumFraction(band.startHz)) * PERCENT
                                }%`,
                                top: 0,
                                bottom: 0,
                                background: OCCUPIED_BAND_FILL,
                            }}
                        />
                    ))}
                    {RF_BANDS.slice(1).map((band) => (
                        <div
                            key={`divider-${band.id}`}
                            aria-hidden
                            style={{
                                position: 'absolute',
                                left: `${spectrumFraction(band.startHz) * PERCENT}%`,
                                top: 0,
                                bottom: 0,
                                width: '1px',
                                background: BAND_DIVIDER_COLOR,
                            }}
                        />
                    ))}
                    {marks.map((mark) => (
                        <div
                            key={mark.uuid}
                            aria-hidden
                            style={{
                                position: 'absolute',
                                left: `${mark.fraction * PERCENT}%`,
                                top: `${TICK_INSET_PX}px`,
                                bottom: `${TICK_INSET_PX}px`,
                                width: `${TICK_WIDTH_PX}px`,
                                marginLeft: `${-TICK_WIDTH_PX / 2}px`,
                                borderRadius: `${TICK_RADIUS_PX}px`,
                                background: mark.isActive
                                    ? HUD_COLORS.ACCENT
                                    : INACTIVE_TICK_COLOR,
                            }}
                        />
                    ))}
                </div>
                <div
                    style={{
                        color: HUD_COLORS.TEXT_MUTED,
                        fontFamily: HUD_FONT.FAMILY,
                        fontSize: `${BAND_LABEL_SIZE_PX}px`,
                        letterSpacing: '0.04em',
                    }}
                >
                    {caption}
                </div>
            </button>
        </section>
    );
};

export default RadioSpectrumStrip;
