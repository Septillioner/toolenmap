import * as THREE from 'three';
// @ts-ignore
import { gstime } from 'satellite.js';

import { CONFIG } from '../../../../config';
import type { EarthSettings } from '../../../../types/earth';
import { borderModeToUniform, getBorderStrength } from './borderOverlay';
import { createBlackAtmosphere, createBlackOceanShell } from './blackOceanShell';
import { createBorderShell } from './borderShell';
import { createCountryOutlines } from './countryOutlines';
import { createFlatMapShell } from './flatMapShell';
import { createRealisticEarth } from './realisticEarth';
import { createWireframeEarth } from './wireframeEarth';

export const EARTH_PICK_GROUP_NAME = 'EarthPickGroup';

export const createEarth = (scene: THREE.Scene) => {
    const earthGroup = new THREE.Group();
    earthGroup.name = EARTH_PICK_GROUP_NAME;
    scene.add(earthGroup);

    const sphereGeometry = new THREE.SphereGeometry(CONFIG.EARTH.RADIUS, CONFIG.EARTH.SEGMENTS, CONFIG.EARTH.SEGMENTS);

    const realistic = createRealisticEarth(sphereGeometry);
    const oceanShell = createBlackOceanShell(sphereGeometry);
    const blackAtmosphere = createBlackAtmosphere(sphereGeometry);
    const flatMapShell = createFlatMapShell(sphereGeometry);
    const borderShell = createBorderShell(sphereGeometry);
    const countryOutlines = createCountryOutlines();
    const wireframe = createWireframeEarth(sphereGeometry);

    earthGroup.add(realistic.group);
    earthGroup.add(oceanShell.mesh);
    earthGroup.add(flatMapShell.mesh);
    earthGroup.add(borderShell.mesh);
    earthGroup.add(countryOutlines.mesh);
    earthGroup.add(blackAtmosphere.mesh);
    earthGroup.add(wireframe.mesh);

    const updateEarth = (date: Date, sunDirection: THREE.Vector3) => {
        realistic.sunDirectionUniform.value.copy(sunDirection);
        blackAtmosphere.sunDirectionUniform.value.copy(sunDirection);

        const gmst = gstime(date);
        realistic.updateRotation(gmst);
        oceanShell.updateRotation(gmst);
        flatMapShell.updateRotation(gmst);
        borderShell.updateRotation(gmst);
        countryOutlines.updateRotation(gmst);
        wireframe.updateRotation(gmst);
    };

    const setEarthSettings = ({ layer, border, wireframe: wireframeOn }: EarthSettings) => {
        const isBlack = layer === 'black';
        const showCountryOutlines = border === 'countrylines';
        const showRasterOutline = border === 'outline';

        realistic.setVisible(!isBlack);
        oceanShell.setVisible(isBlack);
        flatMapShell.setVisible(isBlack);
        blackAtmosphere.setVisible(isBlack);
        countryOutlines.setVisible(showCountryOutlines);

        if (isBlack) {
            borderShell.setVisible(showRasterOutline);
            if (showRasterOutline) {
                borderShell.setMode('outline');
            }
            realistic.setBorder(borderModeToUniform('none'), 0);
        } else {
            borderShell.setVisible(false);
            realistic.setTextureSet(layer);
            realistic.setBorder(
                borderModeToUniform(showRasterOutline ? 'outline' : 'none'),
                getBorderStrength(showRasterOutline ? 'outline' : 'none'),
            );
        }

        wireframe.setEnabled(wireframeOn);
    };

    return { globe: realistic.globe, earthGroup, updateEarth, setEarthSettings };
};
