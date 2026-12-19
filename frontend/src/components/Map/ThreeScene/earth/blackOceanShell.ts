import * as THREE from 'three';
// @ts-ignore
import { MeshBasicNodeMaterial } from 'three/webgpu';
// @ts-ignore
import {
    cameraPosition,
    color,
    float,
    mix,
    normalize,
    normalWorldGeometry,
    positionWorld,
    uniform,
    vec3,
    vec4,
} from 'three/tsl';

import { CONFIG } from '../../../../config';

const skipRaycast: THREE.Mesh['raycast'] = () => {};

export interface BlackOceanShell {
    mesh: THREE.Mesh;
    setVisible: (visible: boolean) => void;
    setColor: (colorHex: string) => void;
    dispose: () => void;
}

export interface BlackAtmosphereShell {
    mesh: THREE.Mesh;
    sunDirectionUniform: { value: THREE.Vector3 };
    setVisible: (visible: boolean) => void;
    dispose: () => void;
}

export function createBlackOceanShell(sphereGeometry: THREE.SphereGeometry): BlackOceanShell {
    const material = new THREE.MeshBasicMaterial({
        color: CONFIG.EARTH.BLACK_OCEAN_COLOR,
        depthTest: true,
    });

    const mesh = new THREE.Mesh(sphereGeometry, material);
    mesh.name = 'EarthBlackOcean';
    mesh.visible = false;

    return {
        mesh,
        setVisible: (visible) => {
            mesh.visible = visible;
        },
        // Neon reuses this base shell with its own near-black color.
        setColor: (colorHex) => {
            material.color.set(colorHex);
        },
        dispose: () => {
            material.dispose();
        },
    };
}

export function createBlackAtmosphere(sphereGeometry: THREE.SphereGeometry): BlackAtmosphereShell {
    const sunDirectionUniform = uniform(vec3(1, 0, 0));
    const limbColor = uniform(color(CONFIG.EARTH.BLACK_ATMOSPHERE_COLOR));
    const limbOpacity = uniform(float(CONFIG.EARTH.BLACK_ATMOSPHERE_OPACITY));
    const fresnelStart = uniform(float(CONFIG.EARTH.BLACK_ATMOSPHERE_FRESNEL_START));
    const fresnelPower = uniform(float(CONFIG.EARTH.BLACK_ATMOSPHERE_FRESNEL_POWER));
    const nightLimb = uniform(float(CONFIG.EARTH.BLACK_ATMOSPHERE_NIGHT_LIMB));

    const viewDirection = positionWorld.sub(cameraPosition).normalize();
    const fresnel = viewDirection.dot(normalWorldGeometry).abs().oneMinus().toVar();
    const sunOrientation = normalWorldGeometry.dot(normalize(sunDirectionUniform)).toVar();
    const dayLimb = sunOrientation.smoothstep(-0.4, 0.65);
    const sunFade = mix(nightLimb, float(1), dayLimb);

    const alpha = fresnel.remap(fresnelStart, 1, 1, 0).pow(fresnelPower).mul(limbOpacity).mul(sunFade);

    const material = new MeshBasicNodeMaterial({
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
    });
    material.outputNode = vec4(limbColor, alpha);

    const mesh = new THREE.Mesh(sphereGeometry, material);
    mesh.name = 'EarthBlackAtmosphere';
    mesh.visible = false;
    mesh.scale.setScalar(CONFIG.EARTH.ATMOSPHERE_SCALE);
    mesh.renderOrder = CONFIG.EARTH.ATMOSPHERE_RENDER_ORDER;
    mesh.raycast = skipRaycast;

    return {
        mesh,
        sunDirectionUniform,
        setVisible: (visible) => {
            mesh.visible = visible;
        },
        dispose: () => {
            material.dispose();
        },
    };
}
