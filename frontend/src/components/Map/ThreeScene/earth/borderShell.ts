import * as THREE from 'three';
// @ts-ignore
import { MeshBasicNodeMaterial } from 'three/webgpu';
// @ts-ignore
import { color, float, texture, uv, vec4 } from 'three/tsl';

import type { BorderMode } from '../../../../types/earth';
import { CONFIG } from '../../../../config';
import { BORDER_TEXTURES } from './textureRegistry';

export interface BorderShell {
    mesh: THREE.Mesh;
    setVisible: (visible: boolean) => void;
    setMode: (border: BorderMode) => void;
    updateRotation: (gmst: number) => void;
}

export function createBorderShell(sphereGeometry: THREE.SphereGeometry): BorderShell {
    const textureLoader = new THREE.TextureLoader();
    const borderTexture = new THREE.Texture();
    const borderLineColor = color(CONFIG.EARTH.BORDER_LINE_COLOR);
    const strength = float(CONFIG.EARTH.BORDER_OVERLAY_STRENGTH);

    const sample = texture(borderTexture, uv());
    const lineMask = sample.rgb.length().smoothstep(0.05, 0.3);

    const material = new MeshBasicNodeMaterial({
        transparent: true,
        depthWrite: false,
    });
    material.outputNode = vec4(borderLineColor, lineMask.mul(strength));

    const mesh = new THREE.Mesh(sphereGeometry, material);
    mesh.name = 'EarthBorderShell';
    mesh.visible = false;
    mesh.renderOrder = 2;
    mesh.scale.setScalar(CONFIG.EARTH.BORDER_SHELL_SCALE);

    let loadedMode: BorderMode | 'none' = 'none';
    let loadingMode: BorderMode | null = null;

    const loadTexture = (border: Exclude<BorderMode, 'none'>) => {
        if (loadedMode === border || loadingMode === border) return;
        loadingMode = border;

        textureLoader.load(BORDER_TEXTURES[border], (tex) => {
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.anisotropy = CONFIG.EARTH.BORDER_TEXTURE_ANISOTROPY;
            borderTexture.image = tex.image;
            borderTexture.needsUpdate = true;
            loadedMode = border;
            loadingMode = null;
        });
    };

    const setMode = (border: BorderMode) => {
        if (border === 'none') return;
        loadTexture(border);
    };

    return {
        mesh,
        setVisible: (visible) => {
            mesh.visible = visible;
        },
        setMode,
        updateRotation: (gmst) => {
            mesh.rotation.y = gmst - Math.PI;
        },
    };
}
