import React from 'react';
import type { Satellite, SatelliteLiveTrack } from '../../../types/satellite';
import HudSectionHeader from '../../Map/ThreeScene/ui/HudSectionHeader';
import { OverlayToggleButtons } from '../../Map/ThreeScene/ui/OverlayLegend';
import type {
    SelectedOverlayId,
    SelectedOverlayVisibility,
} from '../../Map/ThreeScene/hooks/useSelectedOverlayVisibility';
import { HUD_SURFACE } from '../../Map/ThreeScene/ui/toolbarStyles';
import {
    CardActionButton,
    CardActionRow,
    InfoRow,
    InfoRowStack,
    MISSING_VALUE,
    formatAltitudeKm,
    formatSignedDegrees,
    formatSpeedKmS,
} from './satelliteCardParts';
import RadioSpectrumStrip from './RadioSpectrumStrip';
import { useSatelliteTransmitters } from './useSatelliteTransmitters';
import { useHudLayout } from '../../Map/ThreeScene/hooks/useHudLayout';

const LIVE_SECTION_LABEL = 'Live track';
const ACTIONS_SECTION_LABEL = 'Actions';
const OVERLAYS_SECTION_LABEL = 'Overlays';
const FOCUS_ACTION_LABEL = 'Focus';
const SET_RADAR_TARGET_LABEL = 'Set radar target';
const FIND_PASSES_LABEL = 'Find passes';

interface SatelliteOverviewTabProps {
    satellite: Satellite;
    liveTrack: SatelliteLiveTrack | null;
    canFocus: boolean;
    onFocus?: () => void;
    onSetRadarTarget?: (noradId: number) => void;
    onFindPasses?: (satellite: Satellite) => void;
    copyViewLabel: string | null;
    onCopyView?: () => void;
    overlayVisibility?: SelectedOverlayVisibility;
    onOverlayToggle?: (id: SelectedOverlayId) => void;
    onOpenRadio: () => void;
}

const SatelliteOverviewTab: React.FC<SatelliteOverviewTabProps> = ({
    satellite,
    liveTrack,
    canFocus,
    onFocus,
    onSetRadarTarget,
    onFindPasses,
    copyViewLabel,
    onCopyView,
    overlayVisibility,
    onOverlayToggle,
    onOpenRadio,
}) => {
    const { transmitters } = useSatelliteTransmitters(satellite.noradId);
    const { isCompact } = useHudLayout();

    return (
    <div
        style={{
            display: 'flex',
            flexDirection: 'column',
            gap: `${HUD_SURFACE.SECTION_GAP_PX}px`,
        }}
    >
        <section>
            <HudSectionHeader label={LIVE_SECTION_LABEL} />
            <InfoRowStack>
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
                        liveTrack
                            && liveTrack.speedKmS !== null
                            && Number.isFinite(liveTrack.speedKmS)
                            ? formatSpeedKmS(liveTrack.speedKmS)
                            : MISSING_VALUE
                    }
                />
            </InfoRowStack>
        </section>

        <RadioSpectrumStrip
            transmitters={transmitters}
            isCompact={isCompact}
            onOpenRadio={onOpenRadio}
        />

        <section>
            <HudSectionHeader label={ACTIONS_SECTION_LABEL} />
            <CardActionRow>
                <CardActionButton disabled={!canFocus} onClick={() => onFocus?.()}>
                    {FOCUS_ACTION_LABEL}
                </CardActionButton>
                <CardActionButton
                    disabled={!onSetRadarTarget}
                    onClick={() => onSetRadarTarget?.(satellite.noradId)}
                >
                    {SET_RADAR_TARGET_LABEL}
                </CardActionButton>
                <CardActionButton
                    disabled={!onFindPasses}
                    onClick={() => onFindPasses?.(satellite)}
                >
                    {FIND_PASSES_LABEL}
                </CardActionButton>
                {copyViewLabel && onCopyView && (
                    <CardActionButton onClick={onCopyView}>{copyViewLabel}</CardActionButton>
                )}
            </CardActionRow>
        </section>

        {overlayVisibility && onOverlayToggle && (
            <section>
                <HudSectionHeader label={OVERLAYS_SECTION_LABEL} />
                <OverlayToggleButtons
                    visibility={overlayVisibility}
                    onToggle={onOverlayToggle}
                    layout="wrap"
                />
            </section>
        )}
    </div>
    );
};

export default SatelliteOverviewTab;
