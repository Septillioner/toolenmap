import React from 'react';
import type { Satellite } from '../../../types/satellite';
import {
    ANGLE_DECIMALS,
    ECCENTRICITY_DECIMALS,
    INCLINATION_DECIMALS,
    InfoRow,
    InfoRowStack,
    MEAN_MOTION_DECIMALS,
    formatEpochAge,
    formatInclinationDeg,
    formatPeriodMinutes,
} from './satelliteCardParts';

const MEAN_MOTION_UNIT = 'rev/day';

interface SatelliteOrbitTabProps {
    satellite: Satellite;
    nowMs: number;
}

const SatelliteOrbitTab: React.FC<SatelliteOrbitTabProps> = ({ satellite, nowMs }) => (
    <InfoRowStack>
        <InfoRow label="Period" value={formatPeriodMinutes(satellite.meanMotion)} />
        <InfoRow
            label="Inclination"
            value={formatInclinationDeg(satellite.inclination, INCLINATION_DECIMALS)}
        />
        <InfoRow label="Eccentricity" value={satellite.eccentricity.toFixed(ECCENTRICITY_DECIMALS)} />
        <InfoRow label="RAAN" value={`${satellite.raan.toFixed(ANGLE_DECIMALS)}°`} />
        <InfoRow
            label="Arg of Perigee"
            value={`${satellite.argPericenter.toFixed(ANGLE_DECIMALS)}°`}
        />
        <InfoRow label="Mean Anomaly" value={`${satellite.meanAnomaly.toFixed(ANGLE_DECIMALS)}°`} />
        <InfoRow
            label="Mean Motion"
            value={`${satellite.meanMotion.toFixed(MEAN_MOTION_DECIMALS)} ${MEAN_MOTION_UNIT}`}
        />
        <InfoRow label="Epoch age" value={formatEpochAge(satellite.epoch, nowMs)} />
    </InfoRowStack>
);

export default SatelliteOrbitTab;
