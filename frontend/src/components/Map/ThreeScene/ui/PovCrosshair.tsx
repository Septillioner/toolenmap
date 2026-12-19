import type { CSSProperties } from 'react';
import { CONFIG } from '../../../../config';
import { HUD_COLORS, HUD_POV_CROSSHAIR, HUD_STACK } from './toolbarStyles';

interface PovCrosshairProps {
    /** Lock POV engaged on a target: the reticle turns accent blue. */
    isLocked?: boolean;
}

const armBase = (isLocked: boolean): CSSProperties => ({
    position: 'absolute',
    background: isLocked ? HUD_COLORS.ACCENT : HUD_POV_CROSSHAIR.COLOR,
    opacity: HUD_POV_CROSSHAIR.OPACITY,
});

const PovCrosshair = ({ isLocked = false }: PovCrosshairProps) => (
    <div
        aria-hidden="true"
        style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
            zIndex: HUD_STACK.POV_CROSSHAIR_Z_INDEX,
        }}
    >
        <div
            style={{
                position: 'relative',
                width: HUD_POV_CROSSHAIR.ARM_LENGTH_PX,
                height: HUD_POV_CROSSHAIR.ARM_LENGTH_PX,
                transform: isLocked
                    ? `scale(${CONFIG.POV_HUD.RETICLE_LOCKED_SCALE})`
                    : undefined,
            }}
        >
            <div
                style={{
                    ...armBase(isLocked),
                    left: 0,
                    top: '50%',
                    width: '100%',
                    height: HUD_POV_CROSSHAIR.ARM_THICKNESS_PX,
                    transform: 'translateY(-50%)',
                }}
            />
            <div
                style={{
                    ...armBase(isLocked),
                    top: 0,
                    left: '50%',
                    width: HUD_POV_CROSSHAIR.ARM_THICKNESS_PX,
                    height: '100%',
                    transform: 'translateX(-50%)',
                }}
            />
        </div>
    </div>
);

export default PovCrosshair;
