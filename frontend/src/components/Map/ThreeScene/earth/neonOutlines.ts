import * as THREE from 'three';
import { CONFIG } from '../../../../config';

export interface NeonOutlines {
    group: THREE.Group;
    setVisible: (visible: boolean) => void;
    dispose: () => void;
}

const skipRaycast: THREE.LineSegments['raycast'] = () => {};

const createPassMaterial = (opacity: number): THREE.LineBasicMaterial =>
    new THREE.LineBasicMaterial({
        color: CONFIG.EARTH.NEON_LINE_COLOR,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthTest: true,
        depthWrite: false,
        toneMapped: false,
    });

/**
 * Glowing country/coast lines for the neon layer. No bloom postprocessing:
 * two additive passes of the same line geometry fake the glow — an exact core
 * plus a slightly lifted halo shell (GL linewidth is ignored on WebGL2).
 * The geometry is shared with the plain country outlines, which own and
 * dispose it; this module only owns its materials.
 */
export function createNeonOutlines(outlineGeometry: THREE.BufferGeometry): NeonOutlines {
    const group = new THREE.Group();
    group.name = 'EarthNeonOutlines';
    group.visible = false;

    const coreMaterial = createPassMaterial(CONFIG.EARTH.NEON_LINE_CORE_OPACITY);
    const haloMaterial = createPassMaterial(CONFIG.EARTH.NEON_LINE_HALO_OPACITY);

    const core = new THREE.LineSegments(outlineGeometry, coreMaterial);
    core.name = 'EarthNeonOutlineCore';
    core.raycast = skipRaycast;
    core.renderOrder = CONFIG.EARTH.COUNTRY_OUTLINE_RENDER_ORDER;

    const halo = new THREE.LineSegments(outlineGeometry, haloMaterial);
    halo.name = 'EarthNeonOutlineHalo';
    halo.raycast = skipRaycast;
    halo.renderOrder = CONFIG.EARTH.COUNTRY_OUTLINE_RENDER_ORDER;
    halo.scale.setScalar(CONFIG.EARTH.NEON_LINE_HALO_SCALE);

    group.add(core);
    group.add(halo);

    return {
        group,
        setVisible: (visible) => {
            group.visible = visible;
        },
        dispose: () => {
            coreMaterial.dispose();
            haloMaterial.dispose();
        },
    };
}
