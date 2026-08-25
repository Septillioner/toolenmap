
export const CONFIG = {
    DEBUG: {
        PERF_LOG: import.meta.env.DEV,
    },

    // Scene Settings
    SCENE: {
        BACKGROUND_COLOR: '#000000',
        FOV: 25,
        NEAR: 0.1,
        FAR: 5000,
        MAX_PIXEL_RATIO: 1.5,
        ANTIALIAS: true,
        MSAA_SAMPLES: 4,
        ALPHA: false,
        POWER_PREFERENCE: 'high-performance' as const,
        INITIAL_CAMERA_POSITION: { x: 4.5, y: 2, z: 3 }
    },

    SUN: {
        LIGHT_INTENSITY: 2.6,
        LIGHT_COLOR: 0xfff4e5,
    },

    // Earth Settings
    EARTH: {
        RADIUS: 1, // Normalized radius
        SEGMENTS: 96,
        TEXTURE_PATH: '/assets/earth_texture.jpg', // Placeholder if needed
        BUMP_SCALE: 0.08,
        SPECULAR_COLOR: 0x333333,
        SHININESS: 5,
        ROUGHNESS_LOW: 0.16,
        ROUGHNESS_HIGH: 0.42,
        CLOUD_WHITEN: 1.45,
        NIGHT_LIGHTS_BOOST: 1.75,
        DAY_TERMINATOR_MIN: -0.18,
        DAY_TERMINATOR_MAX: 0.48,
        LAYER_ANISOTROPY: { '8k': 8, '4k': 4 } as const,
        BORDER_TEXTURE_ANISOTROPY: 8,
        BORDER_OVERLAY_STRENGTH: 0.85,
        BORDER_LINE_COLOR: '#8aa4b8',
        BLACK_OCEAN_COLOR: '#061e2c',
        FLAT_MAP_PATH: '/textures/planets/earth_flat_4096.png',
        FLAT_LAND_COLOR: '#4d7586',
        LAND_MASK_EDGE_MIN: 0.18,
        LAND_MASK_EDGE_MAX: 0.58,
        LAND_SHELL_SCALE: 1.0015,
        BORDER_SHELL_SCALE: 1.003,
        COUNTRY_OUTLINE_RADIUS_SCALE: 1.0025,
        COUNTRY_OUTLINE_OPACITY: 0.85,
        COUNTRY_OUTLINE_RENDER_ORDER: 2,
        WIREFRAME_COLOR: '#3a3a3a',
        WIREFRAME_OPACITY: 0.6,
        GRID_LAT_STEP: 15,
        GRID_LON_STEP: 15,
        ATMOSPHERE_SCALE: 1.055,
        ATMOSPHERE_RENDER_ORDER: 4,
        ATMOSPHERE_DAY_COLOR: '#5b9fd4',
        ATMOSPHERE_TWILIGHT_COLOR: '#ff6a2a',
        ATMOSPHERE_FRESNEL_START: 0.55,
        ATMOSPHERE_FRESNEL_POWER: 2.1,
        ATMOSPHERE_GLOBE_MIX_POWER: 1.45,
        ATMOSPHERE_BORDER_ALPHA_SCALE: 0.85,
        BLACK_ATMOSPHERE_COLOR: '#6ea7d4',
        BLACK_ATMOSPHERE_OPACITY: 0.9,
        BLACK_ATMOSPHERE_FRESNEL_START: 0.58,
        BLACK_ATMOSPHERE_FRESNEL_POWER: 2.2,
        BLACK_ATMOSPHERE_NIGHT_LIMB: 0.32,
        COUNTRY_LINES_OCEAN_COLOR: '#0d1117',
        COUNTRY_LINES_LINE_BOOST: 1.2,
    },

    // Satellite Settings
    SATELLITE: {
        SIZE: 0.0010,
        COLOR: 0xffc266,
        // Visible instanced dots: CSS pixels (star-like). Not used for raycast.
        POINT_SIZE: 2,
        // Hidden THREE.Points material size in CSS pixels. Raycast ignores this; see HOVER/CLICK pick radii.
        PICK_POINT_SIZE: 16,
        SIZE_ATTENUATION: false,
        TONE_MAPPED: false,
        RENDER_ORDER: 999,
        HOVER_RING_COLOR: 0xc5d4e0,
        // CSS-pixel radii (same space as POINT_SIZE). Distance-scaled so the outline stays tight.
        HOVER_RING_INNER: 3,
        HOVER_RING_OUTER: 4,
        HOVER_RING_SEGMENTS: 48,
        HOVER_RING_OPACITY: 0.9,
        HOVER_RING_RENDER_ORDER: 1000,
        UPDATE_INTERVAL_MS: 1000,
        MAX_VISIBLE_SATELLITES: 8000,
        OPACITY: 1,
        // Raycaster Points.threshold is world units (Earth radius = 1). Convert these CSS-px
        // radii at camera distance so zoom does not inflate the hit cylinder (old 0.02 world
        // was larger than the previous 0.012 hover-ring hole and stole hits across the globe).
        HOVER_PICK_RADIUS_PX: 4,
        CLICK_PICK_RADIUS_PX: 8,
    },

    // Orbit Settings
    ORBIT: {
        COLOR: 0xd4e8f5,
        OPACITY: 0.85,
        SEGMENTS: 360,
        PREDICTION_MULTIPLIER: 1.0,
        RENDER_ORDER: 998,
        TONE_MAPPED: false,
        // All-visible orbits: one LineSegments mesh, not MAX_VISIBLE_SATELLITES Line objects.
        MAX_ALL_ORBITS: 500,
        ALL_SEGMENTS: 72,
        ALL_OPACITY: 0.28,
    },

    // Camera Controls
    CONTROLS: {
        MIN_DISTANCE: 1.1,
        MAX_DISTANCE: 50,
        ENABLE_DAMPING: true,
        DAMPING_FACTOR: 0.05,
        ENABLE_ZOOM: true,
        ZOOM_SPEED: 1.2,
        AUTO_ROTATE: false,
        AUTO_ROTATE_SPEED: 0.5
    },

    // Animation / Interaction
    ANIMATION: {
        FOCUS_DURATION: 1500, // ms for camera to fly to satellite
        FOCUS_DISTANCE: 0.3   // Distance from satellite when focused
    },

    // LERP_FACTOR stays below CONTROLS.DAMPING_FACTOR so tracking does not fight orbit damping.
    FOLLOW: {
        DISTANCE: 0.35,
        LERP_FACTOR: 0.08,
    },

    RADAR: {
        RANGE_KM: 2000,
        MAX_RESULTS: 8,
        COLOR: 0x4db2ff,
        DISC_OPACITY: 0.12,
        RING_OPACITY: 0.75,
        RING_INNER_RATIO: 0.97,
        RING_SEGMENTS: 64,
        CENTER_RADIUS_RATIO: 0.015,
        SURFACE_LIFT: 0.004,
        RENDER_ORDER: 997,
        LIST_REFRESH_MS: 250,
    },
};
