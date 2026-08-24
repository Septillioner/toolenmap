import * as THREE from 'three';
import { CONFIG } from '../../../../config';

const skipRaycast: THREE.Mesh['raycast'] = () => {};

export interface BlackOceanShell {
    mesh: THREE.Mesh;
    setVisible: (visible: boolean) => void;
    updateRotation: (gmst: number) => void;
}

export interface BlackAtmosphereShell {
    mesh: THREE.Mesh;
    setVisible: (visible: boolean) => void;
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
        updateRotation: (gmst) => {
            mesh.rotation.y = gmst - Math.PI;
        },
    };
}

export function createBlackAtmosphere(sphereGeometry: THREE.SphereGeometry): BlackAtmosphereShell {
    const material = new THREE.MeshBasicMaterial({
        color: CONFIG.EARTH.BLACK_ATMOSPHERE_COLOR,
        side: THREE.BackSide,
        transparent: true,
        opacity: CONFIG.EARTH.BLACK_ATMOSPHERE_OPACITY,
        depthWrite: false,
        toneMapped: false,
    });

    const mesh = new THREE.Mesh(sphereGeometry, material);
    mesh.name = 'EarthBlackAtmosphere';
    mesh.visible = false;
    mesh.scale.setScalar(CONFIG.EARTH.ATMOSPHERE_SCALE);
    mesh.renderOrder = CONFIG.EARTH.ATMOSPHERE_RENDER_ORDER;
    mesh.raycast = skipRaycast;

    return {
        mesh,
        setVisible: (visible) => {
            mesh.visible = visible;
        },
    };
}
