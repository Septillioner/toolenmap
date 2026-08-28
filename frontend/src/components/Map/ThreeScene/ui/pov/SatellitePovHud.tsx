import { CONFIG } from '../../../../../config';
import type { PovSatelliteHudSnapshot } from '../../hooks/usePovHud';
import { HUD_COLORS, HUD_FONT } from '../toolbarStyles';
import {
    formatAltitudeKm,
    formatAzimuth,
    formatDegrees,
    formatGeodetic,
    formatPeriodMinutes,
    formatSpeedKmS,
} from './povHudFormat';
import {
    POV_HUD_LAYER_STYLE,
    povHudCenterBlockStyle,
    povHudLabelStyle,
    povHudNumericStyle,
    povHudPanelStyle,
    povHudRowStyle,
    povHudSidePanelStyle,
    povHudStackStyle,
    povHudStatusChipStyle,
    povHudStatusRowStyle,
} from './povHudStyles';

const SEPARATOR = '\u00b7';
const SUNLIT_LABEL = 'DAY';
const ECLIPSE_LABEL = 'NIGHT';
const UNKNOWN_LABEL = '--';
const LABEL_MIN_WIDTH_PX = 56;

interface TelemetryRowProps {
    label: string;
    value: string;
}

const TelemetryRow = ({ label, value }: TelemetryRowProps) => (
    <div style={{ ...povHudRowStyle(), justifyContent: 'space-between' }}>
        <span style={{ ...povHudLabelStyle(), minWidth: `${LABEL_MIN_WIDTH_PX}px` }}>{label}</span>
        <span style={povHudNumericStyle(HUD_FONT.TITLE_SIZE_PX)}>{value}</span>
    </div>
);

const daylightLabel = (isSunlit: boolean | null): string => {
    if (isSunlit == null) {
        return UNKNOWN_LABEL;
    }
    return isSunlit ? SUNLIT_LABEL : ECLIPSE_LABEL;
};

interface SatellitePovHudProps {
    snapshot: PovSatelliteHudSnapshot;
    isCompact: boolean;
    isLive: boolean;
}

/**
 * Satellite-hosted (nadir) first-person HUD: flight telemetry for the host
 * spacecraft. Passes and look angles belong to the observer HUD, not here.
 */
const SatellitePovHud = ({ snapshot, isCompact, isLive }: SatellitePovHudProps) => (
    <div aria-hidden="true" style={POV_HUD_LAYER_STYLE}>
        {snapshot.name && (
            <div
                style={{
                    ...povHudCenterBlockStyle(-CONFIG.POV_HUD.TARGET_BLOCK_OFFSET_PX),
                    transform: 'translate(-50%, -100%)',
                }}
            >
                <div style={{ ...povHudPanelStyle(), ...povHudStackStyle('center') }}>
                    <span style={povHudNumericStyle(HUD_FONT.NAME_SIZE_PX)}>{snapshot.name}</span>
                    <span
                        style={{
                            ...povHudNumericStyle(HUD_FONT.TITLE_SIZE_PX),
                            color: HUD_COLORS.TEXT_MUTED,
                        }}
                    >
                        {`Pitch ${formatDegrees(snapshot.pitchDeg)} ${SEPARATOR} Yaw ${formatAzimuth(snapshot.yawDeg)}`}
                    </span>
                </div>
            </div>
        )}

        {!isCompact && (
            <div style={povHudSidePanelStyle()}>
                <div style={{ ...povHudPanelStyle(), ...povHudStackStyle('stretch') }}>
                    <TelemetryRow label="Alt" value={formatAltitudeKm(snapshot.altitudeKm)} />
                    <TelemetryRow label="Ground" value={formatSpeedKmS(snapshot.groundSpeedKmS)} />
                    <TelemetryRow label="Period" value={formatPeriodMinutes(snapshot.periodMinutes)} />
                    <TelemetryRow
                        label="Subpoint"
                        value={formatGeodetic(snapshot.latitudeDeg, snapshot.longitudeDeg)}
                    />
                </div>
            </div>
        )}

        <div style={povHudStatusRowStyle()}>
            <span style={povHudStatusChipStyle(snapshot.isSunlit === true)}>
                {daylightLabel(snapshot.isSunlit)}
            </span>
            <span style={{ ...povHudLabelStyle(), opacity: HUD_FONT.MUTED_OPACITY }}>
                {SEPARATOR}
            </span>
            <span
                style={{
                    ...povHudStatusChipStyle(isLive),
                    color: isLive ? HUD_COLORS.ACCENT : HUD_COLORS.ERROR,
                    opacity: 1,
                }}
            >
                {isLive ? 'LIVE' : 'SIMULATION'}
            </span>
        </div>
    </div>
);

export default SatellitePovHud;
