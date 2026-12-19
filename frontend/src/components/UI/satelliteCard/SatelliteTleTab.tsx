import React from 'react';
import type { Satellite } from '../../../types/satellite';
import HudSectionHeader from '../../Map/ThreeScene/ui/HudSectionHeader';
import {
    HUD_COLORS,
    HUD_FONT,
    HUD_SURFACE,
    hudNumericTextStyle,
    hudSectionSurfaceStyle,
} from '../../Map/ThreeScene/ui/toolbarStyles';
import {
    INCLINATION_DECIMALS,
    InfoRow,
    InfoRowStack,
    TLE_INCLINATION_DECIMALS,
    formatInclinationDeg,
} from './satelliteCardParts';

const IDENTITY_SECTION_LABEL = 'Identity';
const ELEMENTS_SECTION_LABEL = 'Two-line element';
const INTL_DESIGNATOR_LABEL = 'Intl designator';

interface TleLineFields {
    line1?: string;
    line2?: string;
}

const readTleLines = (satellite: Satellite): string[] => {
    const withLines = satellite as Satellite & TleLineFields;
    return [withLines.line1, withLines.line2].filter(
        (line): line is string => typeof line === 'string' && line.length > 0,
    );
};

const SatelliteTleTab: React.FC<{ satellite: Satellite }> = ({ satellite }) => {
    const tleLines = readTleLines(satellite);
    return (
        <div
            style={{
                display: 'flex',
                flexDirection: 'column',
                gap: `${HUD_SURFACE.SECTION_GAP_PX}px`,
            }}
        >
            <section>
                <HudSectionHeader label={IDENTITY_SECTION_LABEL} />
                <InfoRowStack>
                    <InfoRow label={INTL_DESIGNATOR_LABEL} value={satellite.id} />
                    <InfoRow label="Classification" value={satellite.classification} />
                    <InfoRow
                        label="Inclination"
                        value={formatInclinationDeg(satellite.inclination, TLE_INCLINATION_DECIMALS)}
                    />
                    <InfoRow
                        label="Inclination (rounded)"
                        value={formatInclinationDeg(satellite.inclination, INCLINATION_DECIMALS)}
                    />
                    <InfoRow label="Epoch" value={new Date(satellite.epoch).toUTCString()} />
                </InfoRowStack>
            </section>

            {tleLines.length > 0 && (
                <section>
                    <HudSectionHeader label={ELEMENTS_SECTION_LABEL} />
                    <div
                        style={{
                            ...hudSectionSurfaceStyle(),
                            ...hudNumericTextStyle(HUD_COLORS.TEXT_MUTED),
                            fontSize: `${HUD_FONT.SMALL_SIZE_PX}px`,
                            whiteSpace: 'pre-wrap',
                            wordBreak: 'break-all',
                        }}
                    >
                        {tleLines.join('\n')}
                    </div>
                </section>
            )}
        </div>
    );
};

export default SatelliteTleTab;
