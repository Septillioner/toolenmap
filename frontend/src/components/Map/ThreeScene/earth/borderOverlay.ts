// @ts-ignore
import { mix, float, texture } from 'three/tsl';
import type { BorderMode } from '../../../../types/earth';
import { CONFIG } from '../../../../config';

export const BORDER_NONE = 0;
export const BORDER_OUTLINE = 1;
export const BORDER_COUNTRY = 2;

export const borderModeToUniform = (border: BorderMode): number => {
    if (border === 'outline') return BORDER_OUTLINE;
    if (border === 'countrylines') return BORDER_COUNTRY;
    return BORDER_NONE;
};

export const getBorderStrength = (border: BorderMode): number => {
    return border === 'none' ? 0 : CONFIG.EARTH.BORDER_OVERLAY_STRENGTH;
};
export function applyBorderOverlay(
    realisticOutput: /* @ts-ignore */ any,
    texBlack: ReturnType<typeof texture>,
    texCountry: ReturnType<typeof texture>,
    borderModeUniform: ReturnType<typeof float>,
    borderStrengthUniform: ReturnType<typeof float>,
    lineBoost: ReturnType<typeof float>,
) {
    const outlineMask = texBlack.rgb.length().smoothstep(0.05, 0.3);
    const countryMask = texCountry.rgb.length().smoothstep(0.05, 0.3);
    const borderIsCountry = borderModeUniform.sub(BORDER_OUTLINE).saturate();
    const borderMask = mix(outlineMask, countryMask, borderIsCountry);
    const borderColor = mix(texBlack.rgb, texCountry.rgb.mul(lineBoost), borderIsCountry);
    const overlayMix = borderMask.mul(borderStrengthUniform);
    return mix(realisticOutput, borderColor, overlayMix);
}
