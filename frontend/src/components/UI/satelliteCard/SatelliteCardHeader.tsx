import React from 'react';
import type { Satellite } from '../../../types/satellite';
import HudCloseButton from '../../Map/ThreeScene/ui/HudCloseButton';
import {
    DROPUP,
    HUD_COLORS,
    HUD_FONT,
    HUD_INFO,
    hudNumericTextStyle,
} from '../../Map/ThreeScene/ui/toolbarStyles';

const NORAD_PREFIX = 'NORAD';
const CLOSE_SATELLITE_LABEL = 'Close satellite info';
const STATUS_IN_GROUPS = 'In active groups';
const STATUS_OUT_OF_GROUPS = 'Outside active groups';
const SHOW_IN_GROUP_LABEL = 'Show in group';
const UNKNOWN_GROUP_LABEL = 'Unknown group';
const STATUS_PADDING_Y_PX = 1;
const STATUS_PADDING_X_PX = 6;
const STATUS_RADIUS_PX = 4;
const HUD_FOCUSABLE_CLASS = 'hud-focusable';

interface SatelliteCardHeaderProps {
    satellite: Satellite;
    isInVisibleGroup: boolean;
    resolvedGroupId: string | null;
    onShowInGroup?: (groupId: string) => void;
    onClose: () => void;
}

const SatelliteCardHeader: React.FC<SatelliteCardHeaderProps> = ({
    satellite,
    isInVisibleGroup,
    resolvedGroupId,
    onShowInGroup,
    onClose,
}) => {
    const canShowInGroup = Boolean(resolvedGroupId && onShowInGroup);
    return (
        <div
            style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: `${DROPUP.GAP_PX}px`,
            }}
        >
            <div style={{ minWidth: 0 }}>
                <h3
                    style={{
                        margin: 0,
                        fontSize: `${HUD_INFO.HEADER_SIZE_PX}px`,
                        fontWeight: 600,
                        color: HUD_COLORS.ACCENT,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                    }}
                >
                    {satellite.name}
                </h3>
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: `${DROPUP.GAP_PX}px`,
                        marginTop: `${DROPUP.GAP_PX}px`,
                        fontSize: `${HUD_FONT.BODY_SIZE_PX}px`,
                    }}
                >
                    <span style={hudNumericTextStyle(HUD_COLORS.TEXT_MUTED)}>
                        {NORAD_PREFIX} {satellite.noradId}
                    </span>
                    <span
                        style={{
                            padding: `${STATUS_PADDING_Y_PX}px ${STATUS_PADDING_X_PX}px`,
                            borderRadius: `${STATUS_RADIUS_PX}px`,
                            background: HUD_COLORS.HEADER_FILL,
                            color: isInVisibleGroup ? HUD_COLORS.TEXT_MUTED : HUD_COLORS.TEXT_DIM,
                            fontSize: `${HUD_FONT.SMALL_SIZE_PX}px`,
                            fontWeight: 500,
                        }}
                    >
                        {isInVisibleGroup ? STATUS_IN_GROUPS : STATUS_OUT_OF_GROUPS}
                    </span>
                    {!isInVisibleGroup && (
                        <button
                            type="button"
                            className={HUD_FOCUSABLE_CLASS}
                            disabled={!canShowInGroup}
                            onClick={() => {
                                if (!resolvedGroupId || !onShowInGroup) {
                                    return;
                                }
                                onShowInGroup(resolvedGroupId);
                            }}
                            style={{
                                padding: `${STATUS_PADDING_Y_PX}px ${STATUS_PADDING_X_PX}px`,
                                borderRadius: `${STATUS_RADIUS_PX}px`,
                                background: canShowInGroup
                                    ? HUD_COLORS.ACCENT_FILL
                                    : HUD_COLORS.HEADER_FILL,
                                border: `1px solid ${canShowInGroup ? HUD_COLORS.ACCENT : HUD_COLORS.BORDER}`,
                                color: canShowInGroup ? HUD_COLORS.ACCENT : HUD_COLORS.TEXT_DIM,
                                cursor: canShowInGroup ? 'pointer' : 'not-allowed',
                                fontSize: `${HUD_FONT.SMALL_SIZE_PX}px`,
                                fontFamily: 'inherit',
                                outline: 'none',
                            }}
                        >
                            {resolvedGroupId ? SHOW_IN_GROUP_LABEL : UNKNOWN_GROUP_LABEL}
                        </button>
                    )}
                </div>
            </div>
            <HudCloseButton onClick={onClose} label={CLOSE_SATELLITE_LABEL} />
        </div>
    );
};

export default SatelliteCardHeader;
