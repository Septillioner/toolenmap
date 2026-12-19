# Scene engineering

This guide describes the implementation constraints behind the map, observer tools, and sky renderer. Start with [architecture](architecture.md) for application boundaries and [performance](performance.md) for runtime budgets.

## Coordinate frames

The scene uses Three.js Y-up coordinates. Geographic geometry is defined in `EarthPickGroup` local space, with Greenwich on +X and eastward longitude toward -Z. The conversion is owned by `frontend/src/components/Map/ThreeScene/earth/sphereGeometryCoords.ts`:

```text
x = r cos(latitude) cos(longitude)
y = r sin(latitude)
z = -r cos(latitude) sin(longitude)
longitude = atan2(-z, x)
```

GMST rotation belongs to the Earth group and is applied once through `earthGroupYawFromGmst`. Applying it again to already-local satellite positions, outlines, or orbit samples creates a longitude error. A separate half-turn offset can preserve relative surface positions while reversing the sunlit hemisphere.

Use the shared geographic conversion and orbit-sampling helpers for overlays and tools. Keep observer markers, radar, ground tracks, and Earth picking in the same local frame before converting to scene world coordinates.

## Celestial objects

`frontend/src/utils/celestialEphemeris.ts` owns Sun, Moon, and J2000-to-scene transformations. Astronomy Engine's apparent geocentric J2000 vectors are rotated to equator-of-date, then mapped as EQD X → scene X, EQD Z → scene Y, and EQD Y → scene -Z.

Sun, Moon, Earth rotation, and satellite updates share scene time. The lifecycle updates the Sun first because Earth shading and Moon illumination consume its direction. Ephemeris samples are quantized to scene time, so accelerated simulation must invalidate samples when it crosses a sample boundary.

The Sun uses a compressed render distance while preserving its apparent angular size. Moon placement uses its physical geocentric distance and radius, allowing observer parallax to arise from scene geometry. Celestial world positions must not receive the Earth group's sidereal rotation a second time.

The scene combines its satellite sidereal convention with the apparent celestial frame. Treat changes to GMST, apparent sidereal time, precession, or nutation as a coordinated frame change rather than patching individual objects.

## Observer POV

Observer camera orientation is built from a local east / north / up basis. Reuse the look-angle helpers in `frontend/src/utils/lookAngles.ts` and the camera helpers in `Controls.ts`; a second azimuth / elevation conversion can drift from the HUD and target-lock behavior.

Target locking keeps the observer eye in place and changes its look direction toward the satellite. It is distinct from following a satellite with an orbiting camera. Free-look interactions must remain consistent with the lock state.

The observer sky has its own ground and horizon occlusion. `sky/createPovEnvironment.ts` maintains a depth occluder independently of the visible sky grid so hiding guide lines does not expose satellites below the horizon. A camera-video overlay must retain the appropriate scene occlusion.

Device orientation and camera permissions can depend on a direct user gesture. Preserve that gesture when changing the corresponding controls, especially on iOS. Validate granted and denied permission flows on physical devices using [the mobile checklist](mobile.md#device-validation).

## Earth layers and textures

The realistic layers use day / night textures, while dark and neon layers use dedicated shells and overlays. Keep layer-specific lights and border overlays from rendering twice when switching modes. Vector country outlines share geographic mapping with satellites and must not introduce their own longitude offset.

Texture URLs and sets are defined by `earth/textureRegistry.ts`. Imported assets receive hashed Vite URLs; lazy loading avoids decoding every Earth layer at startup.

For image-backed lazy textures, preserve the distinction between a plain `Texture` and a `DataTexture`. Swapping an image into a data-texture upload path can fail on WebGPU even when another renderer appears to tolerate it. Dispose textures, materials, and geometries through their owning object; shared geometry must have one owner.

## Interaction and HUD

`hooks/useInteraction.ts` coordinates Earth hits and satellite selection. Preserve drag-versus-click handling so orbiting the camera does not accidentally select the object under the final pointer position. Keep satellite picking scoped to the intended picking geometry rather than decorative overlays.

The HUD shares layout variables published by size observers. Toolbar, dock, clock, search, and satellite details should consume these measurements rather than duplicate viewport arithmetic. When changing compact layouts, check safe areas and short windows as well as narrow widths.

Frequent scene positioning stays outside React state updates. Radar list publication and other interface updates occur at their own cadence. A scene change must not silently mutate objects already published to a memoized React list.

## Renderer lifecycle

`hooks/useThreeScene.ts` owns asynchronous renderer initialization and scene teardown. Await `renderer.init()` before treating the scene as ready. WebGL2 fallback is a supported renderer path, not a failed WebGPU scene.

React StrictMode can unmount a scene while initialization is pending. Cleanup must account for initialization finishing after cancellation, dispose the initialized backend, and avoid clearing refs that now belong to a later mount. Dispose scene objects and controls as well as the renderer.

The animation loop depends on scene readiness, not hover-driven interface state. Keep callbacks and refs stable where needed so a tooltip render does not restart the loop.

## Review checklist

- [ ] Geographic and celestial changes use the shared frames and scene clock.
- [ ] Selected and hovered objects still correspond to the intended catalog IDs after LOD changes.
- [ ] Observer POV, free look, and locking agree with reported look angles.
- [ ] Hidden sky guides do not change horizon occlusion.
- [ ] Layer switches and remounts release resources without double disposal.
- [ ] WebGPU and WebGL2 paths are checked when changing renderer-specific code.
- [ ] Mobile permission controls preserve the required user gesture.
- [ ] New behavior is documented here or in the relevant focused guide.
