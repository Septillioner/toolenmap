import React from 'react';
import { HUD_COLORS, HUD_SECTION_HEADER } from './toolbarStyles';

interface HudSectionHeaderProps {
    label: string;
    trailing?: React.ReactNode;
}

const HudSectionHeader: React.FC<HudSectionHeaderProps> = ({ label, trailing }) => (
    <div
        style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: `${HUD_SECTION_HEADER.MARGIN_BOTTOM_PX}px`,
            marginBottom: `${HUD_SECTION_HEADER.MARGIN_BOTTOM_PX}px`,
            fontSize: `${HUD_SECTION_HEADER.FONT_SIZE_PX}px`,
            letterSpacing: `${HUD_SECTION_HEADER.LETTER_SPACING_PX}px`,
            textTransform: 'uppercase',
            color: HUD_COLORS.TEXT_MUTED,
        }}
    >
        <span>{label}</span>
        {trailing}
    </div>
);

export default HudSectionHeader;
