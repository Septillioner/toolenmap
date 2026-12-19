import React from 'react';
import { MINUTES_PER_DAY } from '../../../utils/orbit';
import {
    DROPUP,
    HUD_COLORS,
    HUD_FONT,
    HUD_MOBILE,
    hudNumericTextStyle,
} from '../../Map/ThreeScene/ui/toolbarStyles';

export const MISSING_VALUE = '--';
export const LAT_LNG_DECIMALS = 4;
export const ALTITUDE_DECIMALS = 1;
export const SPEED_DECIMALS = 2;
export const PERIOD_DECIMALS = 1;
export const INCLINATION_DECIMALS = 1;
export const TLE_INCLINATION_DECIMALS = 4;
export const EPOCH_AGE_DECIMALS = 1;
export const ECCENTRICITY_DECIMALS = 7;
export const MEAN_MOTION_DECIMALS = 8;
export const ANGLE_DECIMALS = 4;

const MS_PER_HOUR = 60 * 60 * 1000;
const MS_PER_DAY = 24 * MS_PER_HOUR;
const EPOCH_AGE_HOURS_BEFORE_DAYS = 48;

const ROW_GAP_PX = 4;
const ACTION_PADDING_Y_PX = DROPUP.GAP_PX + 2;
const ACTION_PADDING_X_PX = DROPUP.BUTTON_PADDING_X_PX + 4;
const HUD_FOCUSABLE_CLASS = 'hud-focusable';

export const formatSignedDegrees = (value: number): string =>
    `${value.toFixed(LAT_LNG_DECIMALS)}°`;

export const formatInclinationDeg = (value: number, fractionDigits: number): string =>
    `${value.toFixed(fractionDigits)}°`;

export const formatAltitudeKm = (value: number): string =>
    `${value.toFixed(ALTITUDE_DECIMALS)} km`;

export const formatSpeedKmS = (value: number): string =>
    `${value.toFixed(SPEED_DECIMALS)} km/s`;

export const formatPeriodMinutes = (meanMotionRevPerDay: number): string => {
    if (!Number.isFinite(meanMotionRevPerDay) || meanMotionRevPerDay === 0) {
        return MISSING_VALUE;
    }
    const minutes = MINUTES_PER_DAY / meanMotionRevPerDay;
    if (!Number.isFinite(minutes)) {
        return MISSING_VALUE;
    }
    return `${minutes.toFixed(PERIOD_DECIMALS)} min`;
};

export const epochAgeDays = (epoch: string, nowMs: number): number | null => {
    const epochMs = new Date(epoch).getTime();
    if (!Number.isFinite(epochMs)) {
        return null;
    }
    return (nowMs - epochMs) / MS_PER_DAY;
};

export const formatEpochAge = (epoch: string, nowMs: number): string => {
    const ageDays = epochAgeDays(epoch, nowMs);
    if (ageDays == null) {
        return MISSING_VALUE;
    }
    const ageHours = ageDays * (MS_PER_DAY / MS_PER_HOUR);
    if (Math.abs(ageHours) < EPOCH_AGE_HOURS_BEFORE_DAYS) {
        return `${ageHours.toFixed(EPOCH_AGE_DECIMALS)} h`;
    }
    return `${ageDays.toFixed(EPOCH_AGE_DECIMALS)} d`;
};

export const InfoRow: React.FC<{ label: string; value: string }> = ({ label, value }) => (
    <div
        style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: `${HUD_FONT.BODY_SIZE_PX}px`,
            padding: `${ROW_GAP_PX}px 0`,
            borderBottom: `1px solid ${HUD_COLORS.BORDER_MUTED}`,
            gap: `${DROPUP.GAP_PX}px`,
        }}
    >
        <span style={{ color: HUD_COLORS.TEXT_MUTED, fontWeight: 500 }}>{label}</span>
        <span style={hudNumericTextStyle()}>{value}</span>
    </div>
);

export const InfoRowStack: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: `${ROW_GAP_PX}px` }}>
        {children}
    </div>
);

export const CardActionButton: React.FC<{
    disabled?: boolean;
    onClick: () => void;
    children: string;
}> = ({ disabled = false, onClick, children }) => (
    <button
        type="button"
        className={HUD_FOCUSABLE_CLASS}
        disabled={disabled}
        onClick={onClick}
        style={{
            padding: `${ACTION_PADDING_Y_PX}px ${ACTION_PADDING_X_PX}px`,
            background: disabled ? HUD_COLORS.HEADER_FILL : HUD_COLORS.ACCENT_FILL,
            border: `1px solid ${disabled ? HUD_COLORS.BORDER : HUD_COLORS.ACCENT}`,
            borderRadius: `${DROPUP.BUTTON_RADIUS_PX}px`,
            color: disabled ? HUD_COLORS.TEXT_DIM : HUD_COLORS.ACCENT,
            cursor: disabled ? 'not-allowed' : 'pointer',
            fontSize: `${HUD_FONT.BODY_SIZE_PX}px`,
            fontFamily: 'inherit',
            fontWeight: 600,
            outline: 'none',
            whiteSpace: 'nowrap',
            minHeight: `${HUD_MOBILE.MIN_HIT_TARGET_PX}px`,
            touchAction: 'manipulation',
        }}
    >
        {children}
    </button>
);

export const CardActionRow: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: `${DROPUP.GAP_PX}px` }}>
        {children}
    </div>
);
