# ToolenMap — Proje Haritası

## Genel
React + Three.js (WebGPU/TSL) uydu haritası. Frontend: `frontend/`, backend: `backend/`.

## Performans
- Uydular: `THREE.Points` düz yüksek kontrast noktalar (glow yok)
- Seçili orbit: `LineBasicMaterial` hafif transparan (`OPACITY: 0.4`)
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

Black border: `BORDER_LINE_COLOR` (#8aa4b8) + country/outline texture mask.

## Config
`MAX_VISIBLE_SATELLITES`, `BORDER_LINE_COLOR`, `FLAT_LAND_COLOR`, `GRID_*_STEP`, `MAX_PIXEL_RATIO`
