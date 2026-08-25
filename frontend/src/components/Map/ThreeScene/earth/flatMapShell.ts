import * as THREE from 'three';
// @ts-ignore
import { MeshBasicNodeMaterial } from 'three/webgpu';
// @ts-ignore
import { color, float, texture, uniform, uv, vec4 } from 'three/tsl';

import { CONFIG } from '../../../../config';
import { BLACK_FLAT_MAP } from './textureRegistry';

export interface FlatMapShell {
    mesh: THREE.Mesh;
    setVisible: (visible: boolean) => void;
    setLandColor: (colorHex: string) => void;
    dispose: () => void;
}

export function createFlatMapShell(sphereGeometry: THREE.SphereGeometry): FlatMapShell {
    const textureLoader = new THREE.TextureLoader();
    const flatTexture = textureLoader.load(BLACK_FLAT_MAP);
    flatTexture.colorSpace = THREE.SRGBColorSpace;
    flatTexture.anisotropy = CONFIG.EARTH.BORDER_TEXTURE_ANISOTROPY;

    // Uniform, not a compile-time constant: neon reuses this shell with its own land color.
    const landColor = uniform(color(CONFIG.EARTH.FLAT_LAND_COLOR));
    const sample = texture(flatTexture, uv());
    const landMask = float(1).sub(sample.r).smoothstep(
        CONFIG.EARTH.LAND_MASK_EDGE_MIN,
        CONFIG.EARTH.LAND_MASK_EDGE_MAX,
    );

    const material = new MeshBasicNodeMaterial({
        transparent: true,
        depthWrite: false,
    });
    material.outputNode = vec4(landColor, landMask);

    const mesh = new THREE.Mesh(sphereGeometry, material);
    mesh.name = 'EarthFlatMap';
    mesh.visible = false;
    mesh.renderOrder = 1;
    mesh.scale.setScalar(CONFIG.EARTH.LAND_SHELL_SCALE);

    return {
        mesh,
        setVisible: (visible) => {
            mesh.visible = visible;
        },
        setLandColor: (colorHex) => {
            landColor.value.set(colorHex);
        },
        dispose: () => {
            flatTexture.dispose();
            material.dispose();
        },
    };
}
