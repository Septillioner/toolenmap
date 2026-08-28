import * as THREE from 'three';
// @ts-ignore
import { MeshBasicNodeMaterial } from 'three/webgpu';
// @ts-ignore
import { float, normalWorldGeometry, normalize, texture, uniform, uv, vec3, vec4 } from 'three/tsl';

import { CONFIG } from '../../../../config';
import { CITY_LIGHTS_TEXTURE_PATH } from './textureRegistry';

const skipRaycast: THREE.Mesh['raycast'] = () => {};

const CITY_LIGHTS_TEXTURE_MODE = '4k' as const;

export interface CityLightsShell {
    mesh: THREE.Mesh;
    sunDirectionUniform: { value: THREE.Vector3 };
    setVisible: (visible: boolean) => void;
    dispose: () => void;
}

/**
 * Night-side city lights for the black layer. The realistic 8k/4k globe already
 * mixes its own night texture at the terminator (realisticEarth.ts); this shell
 * exists only because the black layer is unlit flat shells with no night path.
 * Additive blending on top of ocean/land shells; alpha is the night mask.
 */
export function createCityLightsShell(sphereGeometry: THREE.SphereGeometry): CityLightsShell {
    // Imageless Texture = the renderer binds its shared 1x1 black default (zero
    // added light) until the Vite-hashed 4K night image arrives, then rebuilds
    // the GPU texture at full size. Never a DataTexture: isDataTexture forces
    // the writeTexture typed-array upload path, which throws once an image
    // element is swapped in.
    const nightTexture = new THREE.Texture();

    const sunDirectionUniform = uniform(vec3(1, 0, 0));
    const intensity = uniform(float(CONFIG.EARTH.CITY_LIGHTS_INTENSITY));

    const sunOrientation = normalWorldGeometry.dot(normalize(sunDirectionUniform)).toVar();
    const nightMask = sunOrientation.smoothstep(
        CONFIG.EARTH.CITY_LIGHTS_NIGHT_FADE_MIN,
        CONFIG.EARTH.CITY_LIGHTS_NIGHT_FADE_MAX,
    ).oneMinus();
    const lights = texture(nightTexture, uv()).rgb.mul(intensity);

    const material = new MeshBasicNodeMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
    });
    material.outputNode = vec4(lights, nightMask);

    const mesh = new THREE.Mesh(sphereGeometry, material);
    mesh.name = 'EarthCityLights';
    mesh.visible = false;
    mesh.renderOrder = CONFIG.EARTH.CITY_LIGHTS_RENDER_ORDER;
    mesh.scale.setScalar(CONFIG.EARTH.CITY_LIGHTS_SHELL_SCALE);
    mesh.raycast = skipRaycast;

    let isDisposed = false;
    let textureRequested = false;

    const ensureTextureLoaded = () => {
        if (textureRequested) {
            return;
        }
        textureRequested = true;
        new THREE.TextureLoader().load(CITY_LIGHTS_TEXTURE_PATH, (loaded) => {
            if (isDisposed) {
                loaded.dispose();
                return;
            }
            nightTexture.image = loaded.image;
            nightTexture.colorSpace = THREE.SRGBColorSpace;
            nightTexture.anisotropy = CONFIG.EARTH.LAYER_ANISOTROPY[CITY_LIGHTS_TEXTURE_MODE];
            nightTexture.needsUpdate = true;
            loaded.dispose();
        });
    };

    return {
        mesh,
        sunDirectionUniform,
        setVisible: (visible) => {
            if (visible) {
                ensureTextureLoaded();
            }
            mesh.visible = visible;
        },
        dispose: () => {
            if (isDisposed) return;
            isDisposed = true;
            material.dispose();
            nightTexture.dispose();
        },
    };
}
