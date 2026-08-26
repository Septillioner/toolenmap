import type { CSSProperties } from 'react';
import { HUD_POV_CROSSHAIR, HUD_STACK } from './toolbarStyles';

const armBase = (): CSSProperties => ({
    position: 'absolute',
    background: HUD_POV_CROSSHAIR.COLOR,
    opacity: HUD_POV_CROSSHAIR.OPACITY,
});

const PovCrosshair = () => (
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
            }}
        >
            <div
                style={{
                    ...armBase(),
                    left: 0,
                    top: '50%',
                    width: '100%',
                    height: HUD_POV_CROSSHAIR.ARM_THICKNESS_PX,
                    transform: 'translateY(-50%)',
                }}
            />
            <div
                style={{
                    ...armBase(),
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
