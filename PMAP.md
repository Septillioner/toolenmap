# ToolenMap — Proje Haritası

## Genel
React + Three.js (WebGPU/TSL) uydu haritası. Frontend: `frontend/`, backend: `backend/`.

## Performans
- Uydular: WebGPU `Points` 1px olduğu için görünür noktalar instanced `Sprite` + `PointsNodeMaterial` (`shapeCircle`, `POINT_SIZE` CSS px, star-like). Picking ayrı gizli `THREE.Points` (see Satellite pick). Hover focuser: ince `RingGeometry`, `HOVER_RING_INNER`/`OUTER` CSS px, kamera mesafesine scale. Glow yok.
- Seçili orbit: `LineBasicMaterial` hafif transparan (`OPACITY: 0.4`)
- All-visible orbits: toolbar **Yörüngeleri aç** — tek batched `LineSegments`, cap `ORBIT.MAX_ALL_ORBITS` (500). 8000 ayrı Line yok; kapatınca dispose.
- `MAX_VISIBLE_SATELLITES` (8000) cap — All modda bile sınır
- Varsayılan uydu grubu: **ISS** (30K yerine birkaç adet)
- `DEBUG.PERF_LOG` (dev): konsola FPS + uydu sayısı
- `SCENE.MAX_PIXEL_RATIO` (1.5)
- Earth 8K texture'lar lazy-load (`realisticEarth.ensureLoaded()`)
- Border texture'lar lazy-load (`borderShell.setMode`, `realisticEarth.setBorder`)

## Earth render katmanları
| Mod | realistic | blackOceanShell | flatMapShell | borderShell | latLongGrid |
|-----|-----------|-----------------|--------------|-------------|-------------|
| 8k/4k | görünür | gizli | gizli | gizli | toggle |
| black | gizli | `#04131F` | land mask | TSL line mask | toggle |

Black border: `BORDER_LINE_COLOR` (#8aa4b8) + outline texture mask.

Vector country outlines (`countrylines`): `LineSegments` in `countryOutlines.ts`, not the raster `earth_country_8192` overlay. Asset `frontend/src/assets/countryOutlines.json` is a simplified exterior-ring dump of `Downloads/countries.geojson` (Douglas-Peucker 0.15°, ~20k verts, 258 countries). Same geodetic projection as the graticule (`+X`=0°, `-Z`=90°E). Raycast disabled. Rotates with `gmst - PI`. Outline mode stays raster (`borderShell` / realistic overlay).

## Map HUD (bottom-left)
- `MapToolbar`: one compact horizontal icon strip (focus, follow, radar, search, all-orbits, layers, satellite color, shortcuts). Closed by default.
- Map configuration (`LayerPanel`): horizontal dropup strip above the toolbar — earth layers, borders, lat/long in a single row. Opens upward from the layers button; does not stay as a tall panel.
- Satellite point color (`ColorModeDropup`): `default` (`CONFIG.SATELLITE.COLOR`), `inclination` (TLE inclination 0–180°, continuous red→blue wavelength spectrum), `altitude` (live scene-radius km, continuous red→blue across equal-weight bands: LEO 180–2000, MEO 2000–35786, GEO point 35786, HEO >35786 up to 2×GEO then clamp; below 180 km clamps to LEO red). Per-instance `colorNode` via `instancedDynamicBufferAttribute` on visible sprites; sprite material color is white so it does not tint the buffer. Hidden pick Points unchanged. Compact glass `ColorScaleLegend` stays visible above the palette control while inclination or altitude is active (altitude lists LEO/MEO/GEO/HEO ranges).

## Satellite pick
Hover vs click are split. Raycaster `Points.threshold` is CSS-px (`HOVER_PICK_RADIUS_PX` 4, `CLICK_PICK_RADIUS_PX` 8) converted at camera distance — not a fixed world cylinder. Old shared `PICK_THRESHOLD` 0.02 was larger than the previous 0.012 hover-ring hole and stole hits across the globe. Hover shows the ring/tooltip only; it does not select, clear follow, or fly the camera. Click selects; double-click focuses. Re-clicking the same sat does not re-fly. Pointer travel of `DRAG_THRESHOLD_PX` (orbit) suppresses hover and click-pick.

## Click coordinates
Earth click lat/lng is geographic on the equirectangular texture, not a display-rounded copy of the pick point.
- Pick group `EarthPickGroup` includes the lat/long `LineSegments` grid even when hidden. Three.js `Raycaster` still tests invisible objects, and default `Line.threshold` is `1` (full Earth radius), so the first hit snapped onto the 15° graticule. Grid and country outline lines are `raycast`-disabled; pick keeps the first `Mesh` hit.
- Conversion uses sphere `uv` (`lat = uv.y * 180 - 90`, `lng = uv.x * 360 - 180`) so the HUD matches the map, not a tessellated-face XYZ.
- HUD/operator card still format with 4 decimal degrees for display only.
- Graticule XYZ uses `z = -horiz * sin(lon)` so meridians match SphereGeometry (`+X` = 0°, `-Z` = 90°E).

## Radar
Toolbar toggle. Range disc/ring (`RANGE_KM`) at the followed/focused satellite (scene position) or at an Earth-click location (parented to `EarthPickGroup`, SphereGeometry lat/lng). Overlay lists nearby sats by Euclidean scene distance. Files: `useRadar.ts`, `RadarHud.tsx`, `radar/createRadarMesh.ts`.

## Config
`MAX_VISIBLE_SATELLITES`, `MAX_ALL_ORBITS`, `HOVER_PICK_RADIUS_PX`, `CLICK_PICK_RADIUS_PX`, `RADAR.RANGE_KM`, `BORDER_LINE_COLOR`, `COUNTRY_OUTLINE_*`, `FLAT_LAND_COLOR`, `GRID_*_STEP`, `MAX_PIXEL_RATIO`

## Loading screen
Boot overlay in `index.html` covers JS load; React `LoadingScreen` takes over on mount. Hidden when the Three.js scene is created (`useThreeScene.isSceneReady`) and the first satellite list fetch finishes (`listStatus` is `idle` or `error`). Later group changes do not show it again. WebGPU init failure still dismisses the overlay so the fallback message is visible.
