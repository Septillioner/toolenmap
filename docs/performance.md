# Performance and profiling

ToolenMap separates catalog loading, orbital propagation, scene rendering, and HUD updates to keep large groups usable. Budgets below describe configured limits, not guaranteed frame rates.

## Current budgets

| Work | Budget / strategy |
| --- | --- |
| Loaded satellite catalog | Up to 20,000 rows; shared API / client constant |
| Visible satellite instances | Up to 8,000; camera / observer dependent LOD |
| All-visible orbit overlay | Up to 500 orbits, batched as line segments |
| FOV labels | Bounded sprite pool; selection scan every 80 ms |
| Radar nearest-set scan | 33 ms cadence |
| Radar list / look-angle publication | 250 ms cadence; at most 512 results |
| Radar guide lines | At most 16 |
| Stars | Magnitude-sorted draw range, capped at 45,000 |
| Pixel ratio | Default cap 1.5 |

The authoritative values live in `shared/constants.json` and `frontend/src/config/`. Read those sources when changing a budget.

## Design constraints

Satellite propagation runs in a Web Worker; the main thread interpolates the results. Instancing avoids a scene object for every satellite. Loaded and visible counts are separate, and selected targets remain pinned by LOD selection.

Earth transformation is shared within a frame. Radar range selection and label membership use separate scan cadences from visual positioning. Radar uses reusable buffers and bounded nearest-result selection; look angles are calculated at the list publication cadence.

Earth textures load on demand and use hashed build URLs where imported. Stars are downloaded only when needed, and per-frame rotation is separated from less frequent proper-motion buffer updates.

The render loop must not depend on hover-driven React renders. Avoid per-frame allocations, DOM measurements, and React state updates for scene-only changes.

## Enable profiling

Development builds expose the developer tools. Production builds need an explicit measurement flag as well as `?devtools=1`.

PowerShell, from the repository root:

```powershell
$env:VITE_ENABLE_DEVTOOLS = 'true'
npm --prefix frontend run build
Remove-Item Env:VITE_ENABLE_DEVTOOLS
npm --prefix frontend run preview
```

macOS / Linux:

```sh
VITE_ENABLE_DEVTOOLS=true npm --prefix frontend run build
npm --prefix frontend run preview
```

With the backend and required groups populated, visit the preview URL with one of these queries:

```text
?devtools=1&lat=20&lng=40&z=3.5
?devtools=1&groups=starlink&lat=20&lng=40&z=3.5
?devtools=1&groups=starlink&tool=radar&obs=41,29&lat=20&lng=40&z=3.5
?devtools=1&groups=starlink&color=altitude&lat=20&lng=40&z=3.5
?devtools=1&groups=starlink&layer=8k&lat=20&lng=40&z=1.05
```

The HUD exposes CPU stages, frame interval, GPU timing when supported, and scan work frequency. Unpublished measurements display as unavailable rather than zero. Snapshot data is available as `window.__TOOLENMAP_PERF__` in a measurement-enabled session.

## Automated measurement

The optional runner launches local Chrome or Edge through CDP and uses SwiftShader headless rendering:

```sh
node frontend/scripts/measure-perf.mjs
```

Start the measurement preview separately. The runner defaults to `http://127.0.0.1:4173`; configure `MEASURE_ORIGIN` or `CHROME_PATH` when needed. Other supported controls include `MEASURE_SETTLE_MS`, `MEASURE_SAMPLE_MS`, and `MEASURE_DEBUG_PORT`.

Compare CPU stages only between equivalent environments and datasets. Headless SwiftShader frame rate is not a hardware GPU benchmark. For GPU investigations, use a headed browser on the target device and record viewport, DPR, browser, GPU, renderer backend, catalog size, camera pose, and cache state.

Historical measurements are retained in [the original performance notes](archive/OPTIMIZATION.md). They are not current release benchmark results. No new renderer benchmark is implied by this documentation update.
