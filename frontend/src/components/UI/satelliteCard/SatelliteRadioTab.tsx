import React, { useEffect, useMemo, useState } from 'react';
import type { Satellite } from '../../../types/satellite';
import { TRANSMITTER_STATUS_ACTIVE, type Transmitter } from '../../../types/transmitter';
import { useSatelliteTransmitters } from './useSatelliteTransmitters';
import HudSectionHeader from '../../Map/ThreeScene/ui/HudSectionHeader';
import {
    HUD_COLORS,
    HUD_FONT,
    HUD_MOBILE,
    HUD_SURFACE,
    hudSectionSurfaceStyle,
} from '../../Map/ThreeScene/ui/toolbarStyles';
import { useHudLayout } from '../../Map/ThreeScene/hooks/useHudLayout';
import {
    CardActionButton,
    CardActionRow,
    InfoRow,
    InfoRowStack,
    MISSING_VALUE,
} from './satelliteCardParts';
import { formatBaud, formatFrequencyRangeHz } from './radioFormat';

type TransmitterFilterId = 'active' | 'all';

const HUD_FOCUSABLE_CLASS = 'hud-focusable';
const FILTER_GAP_PX = 4;
const FILTER_PADDING_Y_PX = 2;
const FILTER_PADDING_X_PX = 8;
const FILTER_HEIGHT_PX = 22;

const FILTERS: readonly { id: TransmitterFilterId; label: string }[] = [
    { id: 'active', label: 'Active' },
    { id: 'all', label: 'All' },
];

const LOADING_MESSAGE = 'Loading transmitters...';
const EMPTY_MESSAGE = 'No transmitters in catalog for this satellite.';
const EMPTY_ACTIVE_MESSAGE = 'No active transmitters. Switch to All to see retired entries.';
const ERROR_MESSAGE = 'Could not load transmitters.';
const RETRY_LABEL = 'Retry';
const DOWNLINK_LABEL = 'Downlink';
const UPLINK_LABEL = 'Uplink';
const MODE_LABEL = 'Mode';
const UPLINK_MODE_LABEL = 'Uplink mode';
const BAUD_LABEL = 'Baud';
const SERVICE_LABEL = 'Service';
const TYPE_LABEL = 'Type';
const STATUS_LABEL = 'Status';
const UNNAMED_TRANSMITTER = 'Unnamed transmitter';
const SECTION_LABEL = 'Transmitters';

const hasUplink = (transmitter: Transmitter): boolean =>
    transmitter.uplink_low != null || transmitter.uplink_high != null;

const messageStyle = (color: string): React.CSSProperties => ({
    color,
    fontFamily: HUD_FONT.FAMILY,
    fontSize: `${HUD_FONT.BODY_SIZE_PX}px`,
});

const filterButtonStyle = (isActive: boolean, isCompact: boolean): React.CSSProperties => ({
    padding: `${FILTER_PADDING_Y_PX}px ${FILTER_PADDING_X_PX}px`,
    minHeight: `${isCompact ? HUD_MOBILE.MIN_HIT_TARGET_PX : FILTER_HEIGHT_PX}px`,
    background: isActive ? HUD_COLORS.ACCENT_FILL : 'transparent',
    border: `1px solid ${isActive ? HUD_COLORS.ACCENT : HUD_COLORS.BORDER_MUTED}`,
    borderRadius: `${HUD_SURFACE.SECTION_RADIUS_PX}px`,
    color: isActive ? HUD_COLORS.ACCENT : HUD_COLORS.TEXT_MUTED,
    fontFamily: 'inherit',
    fontSize: `${HUD_FONT.BODY_SIZE_PX}px`,
    fontWeight: 600,
    cursor: 'pointer',
    outline: 'none',
    touchAction: 'manipulation',
});

const TransmitterCard: React.FC<{ transmitter: Transmitter }> = ({ transmitter }) => (
    <div style={hudSectionSurfaceStyle()}>
        <div
            style={{
                color: HUD_COLORS.TEXT,
                fontFamily: HUD_FONT.FAMILY,
                fontSize: `${HUD_FONT.BODY_SIZE_PX}px`,
                fontWeight: 600,
                marginBottom: `${HUD_SURFACE.SECTION_GAP_PX}px`,
            }}
        >
            {transmitter.description ?? UNNAMED_TRANSMITTER}
        </div>
        <InfoRowStack>
            <InfoRow
                label={DOWNLINK_LABEL}
                value={formatFrequencyRangeHz(transmitter.downlink_low, transmitter.downlink_high)}
            />
            {hasUplink(transmitter) && (
                <InfoRow
                    label={UPLINK_LABEL}
                    value={formatFrequencyRangeHz(transmitter.uplink_low, transmitter.uplink_high)}
                />
            )}
            <InfoRow label={MODE_LABEL} value={transmitter.mode ?? MISSING_VALUE} />
            {transmitter.uplink_mode != null && transmitter.uplink_mode !== transmitter.mode && (
                <InfoRow label={UPLINK_MODE_LABEL} value={transmitter.uplink_mode} />
            )}
            {transmitter.baud != null && (
                <InfoRow label={BAUD_LABEL} value={formatBaud(transmitter.baud)} />
            )}
            <InfoRow label={TYPE_LABEL} value={transmitter.type ?? MISSING_VALUE} />
            <InfoRow label={STATUS_LABEL} value={transmitter.status ?? MISSING_VALUE} />
            <InfoRow label={SERVICE_LABEL} value={transmitter.service ?? MISSING_VALUE} />
        </InfoRowStack>
    </div>
);

/** Radio payload of the selected satellite; shares the cached fetch with the Overview strip. */
const SatelliteRadioTab: React.FC<{ satellite: Satellite }> = ({ satellite }) => {
    const [filter, setFilter] = useState<TransmitterFilterId>('active');
    const { isCompact } = useHudLayout();

    const noradId = satellite.noradId;
    const { transmitters, status, retry } = useSatelliteTransmitters(noradId);

    useEffect(() => {
        setFilter('active');
    }, [noradId]);

    const visibleTransmitters = useMemo(() => {
        if (filter === 'all') {
            return transmitters;
        }
        return transmitters.filter(
            (transmitter) => transmitter.status === TRANSMITTER_STATUS_ACTIVE,
        );
    }, [transmitters, filter]);

    const body = (() => {
        if (status === 'loading') {
            return <div style={messageStyle(HUD_COLORS.TEXT_MUTED)}>{LOADING_MESSAGE}</div>;
        }
        if (status === 'error') {
            return (
                <div
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: `${HUD_SURFACE.SECTION_GAP_PX}px`,
                    }}
                >
                    <div style={messageStyle(HUD_COLORS.ERROR)}>{ERROR_MESSAGE}</div>
                    <CardActionRow>
                        <CardActionButton onClick={retry}>{RETRY_LABEL}</CardActionButton>
                    </CardActionRow>
                </div>
            );
        }
        if (visibleTransmitters.length === 0) {
            const message = transmitters.length > 0 ? EMPTY_ACTIVE_MESSAGE : EMPTY_MESSAGE;
            return <div style={messageStyle(HUD_COLORS.TEXT_MUTED)}>{message}</div>;
        }
        return (
            <div
                style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: `${HUD_SURFACE.SECTION_GAP_PX}px`,
                }}
            >
                {visibleTransmitters.map((transmitter) => (
                    <TransmitterCard key={transmitter.uuid} transmitter={transmitter} />
                ))}
            </div>
        );
    })();

    return (
        <section>
            <HudSectionHeader
                label={SECTION_LABEL}
                trailing={
                    <div style={{ display: 'flex', gap: `${FILTER_GAP_PX}px` }}>
                        {FILTERS.map((option) => (
                            <button
                                key={option.id}
                                type="button"
                                className={HUD_FOCUSABLE_CLASS}
                                aria-pressed={filter === option.id}
                                style={filterButtonStyle(filter === option.id, isCompact)}
                                onClick={() => setFilter(option.id)}
                            >
                                {option.label}
                            </button>
                        ))}
                    </div>
                }
            />
            {body}
        </section>
    );
};

export default SatelliteRadioTab;
