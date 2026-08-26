import * as THREE from 'three';
// @ts-ignore
import { MeshStandardNodeMaterial, MeshBasicNodeMaterial } from 'three/webgpu';
// @ts-ignore
import { step, normalWorldGeometry, output, texture, vec3, vec4, normalize, positionWorld, bumpMap, cameraPosition, color, uniform, mix, max, float, oneMinus } from 'three/tsl';

import { CONFIG } from '../../../../config';
import { applyBorderOverlay, BORDER_NONE } from './borderOverlay';
import { BORDER_TEXTURES, EARTH_TEXTURE_SETS, type RealisticTextureMode } from './textureRegistry';

const skipRaycast: THREE.Mesh['raycast'] = () => {};

// Imageless Texture = the renderer binds its shared 1x1 black default until the
// real image is assigned, then rebuilds the GPU texture at full size. Never a
// DataTexture: isDataTexture forces the writeTexture typed-array upload path,
// which throws once an image element is swapped in (WebGPU backend).
const createLazyTexture = (): THREE.Texture => new THREE.Texture();

export interface RealisticEarth {
    group: THREE.Group;
    globe: THREE.Mesh;
    atmosphere: THREE.Mesh;
    sunDirectionUniform: { value: THREE.Vector3 };
    borderModeUniform: { value: number };
    borderStrengthUniform: { value: number };
    ensureLoaded: () => void;
    setTextureSet: (mode: RealisticTextureMode) => void;
    setBorder: (mode: number, strength: number) => void;
    setVisible: (visible: boolean) => void;
    setAtmosphereVisible: (visible: boolean) => void;
    dispose: () => void;
}

export function createRealisticEarth(sphereGeometry: THREE.SphereGeometry): RealisticEarth {
    const group = new THREE.Group();
    const textureLoader = new THREE.TextureLoader();

    const dayTexture = createLazyTexture();
    const nightTexture = createLazyTexture();
    const cloudsTexture = createLazyTexture();
    const blackTexture = createLazyTexture();
    const countryTexture = createLazyTexture();

    let activeTextureMode: RealisticTextureMode | null = null;
    let textureLoadGeneration = 0;
    let borderTexturesLoaded = false;

    const sunDirectionUniform = uniform(vec3(1, 0, 0));
    const borderModeUniform = uniform(float(BORDER_NONE));
    const borderStrengthUniform = uniform(float(0));

    const atmosphereDayColor = uniform(color(CONFIG.EARTH.ATMOSPHERE_DAY_COLOR));
    const atmosphereTwilightColor = uniform(color(CONFIG.EARTH.ATMOSPHERE_TWILIGHT_COLOR));
    const roughnessLow = uniform(CONFIG.EARTH.ROUGHNESS_LOW);
    const roughnessHigh = uniform(CONFIG.EARTH.ROUGHNESS_HIGH);
    const bumpScale = uniform(CONFIG.EARTH.BUMP_SCALE);
    const cloudWhiten = uniform(CONFIG.EARTH.CLOUD_WHITEN);
    const nightLightsBoost = uniform(CONFIG.EARTH.NIGHT_LIGHTS_BOOST);
    const terminatorMin = uniform(CONFIG.EARTH.DAY_TERMINATOR_MIN);
    const terminatorMax = uniform(CONFIG.EARTH.DAY_TERMINATOR_MAX);
    const atmosphereFresnelStart = uniform(CONFIG.EARTH.ATMOSPHERE_FRESNEL_START);
    const atmosphereFresnelPower = uniform(CONFIG.EARTH.ATMOSPHERE_FRESNEL_POWER);
    const atmosphereGlobeMixPower = uniform(CONFIG.EARTH.ATMOSPHERE_GLOBE_MIX_POWER);
    const atmosphereBorderAlphaScale = uniform(CONFIG.EARTH.ATMOSPHERE_BORDER_ALPHA_SCALE);
    const lineBoost = uniform(CONFIG.EARTH.COUNTRY_LINES_LINE_BOOST);

    const viewDirection = positionWorld.sub(cameraPosition).normalize();
    const fresnel = viewDirection.dot(normalWorldGeometry).abs().oneMinus().toVar();
    const sunOrientation = normalWorldGeometry.dot(normalize(sunDirectionUniform)).toVar();

    const atmosphereColor = mix(
        atmosphereTwilightColor,
        atmosphereDayColor,
        sunOrientation.smoothstep(-0.4, 0.4).pow(0.5)
    );

    const globeMaterial = new MeshStandardNodeMaterial();

    const texDay = texture(dayTexture);
    const texNight = texture(nightTexture);
    const texClouds = texture(cloudsTexture);
    const texBlack = texture(blackTexture);
    const texCountry = texture(countryTexture);

    const cloudsStrength = texClouds.b.smoothstep(0.2, 1);
    globeMaterial.colorNode = mix(texDay, vec3(1), cloudsStrength.mul(cloudWhiten));
    globeMaterial.metalnessNode = float(0);

    const roughness = max(texClouds.g, step(0.01, cloudsStrength));
    globeMaterial.roughnessNode = roughness.remap(0, 1, roughnessLow, roughnessHigh);

    const dayStrength = sunOrientation.smoothstep(terminatorMin, terminatorMax);
    const atmosphereDayStrength = sunOrientation.smoothstep(-0.5, 1);
    const atmosphereMix = atmosphereDayStrength.mul(fresnel.pow(atmosphereGlobeMixPower)).clamp(0, 1);

    const nightColor = texNight.rgb.mul(nightLightsBoost);
    let realisticOutput = mix(nightColor, output.rgb, dayStrength);
    realisticOutput = mix(realisticOutput, atmosphereColor, atmosphereMix);

    const finalOutput = applyBorderOverlay(
        realisticOutput,
        texBlack,
        texCountry,
        borderModeUniform,
        borderStrengthUniform,
        lineBoost,
    );
    globeMaterial.outputNode = vec4(finalOutput, output.a);

    const bumpElevation = max(texClouds.r, cloudsStrength);
    globeMaterial.normalNode = bumpMap(bumpElevation, bumpScale);

    const globe = new THREE.Mesh(sphereGeometry, globeMaterial);
    globe.name = 'Earth';
    group.add(globe);

    const atmosphereMaterial = new MeshBasicNodeMaterial({ side: THREE.BackSide, transparent: true });
    let alpha = fresnel.remap(atmosphereFresnelStart, 1, 1, 0).pow(atmosphereFresnelPower);
    // @ts-ignore
    alpha = alpha.mul(sunOrientation.smoothstep(-0.5, 1));
    const borderActive = borderModeUniform.greaterThan(0.5);
    // TSL mix weight: invert the border flag (r183 types reject bool.oneMinus()).
    const blendedAlpha = mix(
        alpha.mul(atmosphereBorderAlphaScale),
        alpha,
        oneMinus(float(borderActive)),
    );
    atmosphereMaterial.outputNode = vec4(atmosphereColor, blendedAlpha);

    const atmosphere = new THREE.Mesh(sphereGeometry, atmosphereMaterial);
    atmosphere.scale.setScalar(CONFIG.EARTH.ATMOSPHERE_SCALE);
    atmosphere.raycast = skipRaycast;
    group.add(atmosphere);

    const assignTexture = (
        target: THREE.Texture,
        src: string,
        colorSpace?: THREE.ColorSpace,
        loadGeneration?: number,
    ) => {
        textureLoader.load(src, (loaded) => {
            if (loadGeneration !== undefined && loadGeneration !== textureLoadGeneration) {
                loaded.dispose();
                return;
            }
            target.image = loaded.image;
            if (colorSpace) target.colorSpace = colorSpace;
            target.needsUpdate = true;
            loaded.dispose();
        });
    };

    const applyAnisotropy = (tex: THREE.Texture, mode: RealisticTextureMode) => {
        tex.anisotropy = CONFIG.EARTH.LAYER_ANISOTROPY[mode];
    };

    const ensureBorderTextures = () => {
        if (borderTexturesLoaded) return;
        borderTexturesLoaded = true;
        assignTexture(blackTexture, BORDER_TEXTURES.outline, THREE.SRGBColorSpace);
        assignTexture(countryTexture, BORDER_TEXTURES.countrylines, THREE.SRGBColorSpace);
        blackTexture.anisotropy = CONFIG.EARTH.BORDER_TEXTURE_ANISOTROPY;
        countryTexture.anisotropy = CONFIG.EARTH.BORDER_TEXTURE_ANISOTROPY;
    };

    const applyTextureSet = (mode: RealisticTextureMode) => {
        if (activeTextureMode === mode) return;
        activeTextureMode = mode;
        textureLoadGeneration += 1;
        const loadGeneration = textureLoadGeneration;

        const paths = EARTH_TEXTURE_SETS[mode];
        assignTexture(dayTexture, paths.day, THREE.SRGBColorSpace, loadGeneration);
        assignTexture(nightTexture, paths.night, THREE.SRGBColorSpace, loadGeneration);
        assignTexture(cloudsTexture, paths.clouds, undefined, loadGeneration);
        applyAnisotropy(dayTexture, mode);
        applyAnisotropy(nightTexture, mode);
        applyAnisotropy(cloudsTexture, mode);
    };

    const setTextureSet = (mode: RealisticTextureMode) => {
        applyTextureSet(mode);
    };

    const ensureLoaded = () => {
        applyTextureSet(activeTextureMode ?? '8k');
    };

    let isDisposed = false;

    return {
        group,
        globe,
        atmosphere,
        sunDirectionUniform,
        borderModeUniform,
        borderStrengthUniform,
        ensureLoaded,
        setTextureSet,
        setBorder: (mode, strength) => {
            if (strength > 0) ensureBorderTextures();
            borderModeUniform.value = mode;
            borderStrengthUniform.value = strength;
        },
        setVisible: (visible) => {
            group.visible = visible;
        },
        setAtmosphereVisible: (visible) => {
            atmosphere.visible = visible;
        },
        dispose: () => {
            if (isDisposed) return;
            isDisposed = true;
            textureLoadGeneration += 1;
            globeMaterial.dispose();
            atmosphereMaterial.dispose();
            dayTexture.dispose();
            nightTexture.dispose();
            cloudsTexture.dispose();
            blackTexture.dispose();
            countryTexture.dispose();
        },
    };
}
