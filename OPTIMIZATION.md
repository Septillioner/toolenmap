# ToolenMap — Ön uç performans raporu

Tarih: 2026-08-25 (yeniden ölçüm aynı gün, radar origin + EarthPickGroup cache sonrası).  
Kaynak: kod incelemesi + ölçüm. Developer Tools HUD (`perfSnapshot.ts`) rAF CPU aşamaları, FOV alt kırılımı, `frame interval` / `idle`, WebGPU timestamp query.  
Radar listesinin 8 satırdan 512’ye çıkarılması ayrı bir **doğruluk** düzeltmesidir; rAF önerileriyle karıştırılmamalıdır.

Headless koşu: `frontend/scripts/measure-perf.mjs` (`vite preview` :4173, Chrome `--headless=new --use-angle=swiftshader`, 1440×900). SwiftShader FPS/GPU/interval headed preview ile karşılaştırılmaz; CPU aşama ms değerleri karşılaştırılır.

---

## 1. Amaç ve kapsam

### Ne ölçüldü

İki ortam:

1. **Interactive DEV HUD** (kullanıcı, ~2026-08-25): Starlink ölçeğinde `total` 6.38 ms, `updateHoverNameLabel` 5.84 ms (%91.6). `worldPositions` 5.48 ms; `getObjectByName` 2.25 ms + `updateMatrixWorld` 2.98 ms. `updateSatellites` / `updateRadar` ~0. Interval ve GPU timestamp bu oturumda yoktu.
2. **Production preview** (`vite build` + `vite preview`, Chrome headless, 1440×900, `?devtools=1`, sabit kamera `lat=20&lng=40`). Senaryo A–F, her biri ~5 s settle + 30 s örnek. GPU timestamp query açık (`trackTimestamp`).

### Ne ölçülmedi

- Chrome Task Manager GPU Memory (MB). `renderer.info.memory` yalnızca doku/geometri **sayısı**.
- Fill-rate (`dpr=1` vs 1.5): SwiftShader headless’te FPS zaten ~3; dpr ayrımı GPU için güvenilir değil.
- Headed GPU VRAM (Task Manager MB).

---

## 2. Mimari özet

Tek `renderer.setAnimationLoop(animate)`; bağımlılık `isSceneReady`. Sıra: sahne saati `tick` → `updateSatellites` → Earth GMST → follow → orbit pivot → radar → selection ring → `controls.update` → orbit look → FOV isimler → `renderer.render`.

Uydu konumları worker’da ~1 Hz SGP4 (sahne zamanı); ana thread interpolasyon + instanced sprite. All-orbits tek `LineSegments`. Earth 8K JPEG lazy. EarthPickGroup `matrixWorld` karede bir kez (`updateEarth`); FOV/radar `localToWorld` cache’den okur.

---

## 3. Ölçüm matrisi

Kamera uzak: `z=3.5`. Yakın: `z=1.05`. Avg ms, 1 Hz HUD penceresi.

### 3a. Önce (headed production preview, radar originsiz)

| Senaryo | FPS | N | CPU total | interval | idle | GPU | fovNames | getObjectByName | updateMatrixWorld | updateSatellites | textures |
|---------|-----|---|-----------|----------|------|-----|----------|-----------------|-------------------|------------------|----------|
| A ISS black uzak | 45 | 21 | 0.46 | 22.5 | 22.1 | 10.7 | 0.07 | 0.02 | 0.03 | 0.00 | 3 |
| B Starlink black uzak | 44 | 8000 | 1.60 | 22.9 | 21.3 | 11.4 | 1.13 | 0.48 | 0.49 | 0.05 | 3 |
| C B + radar URL (origin yok) | 43 | 8000 | 1.52 | 23.4 | 21.9 | 11.4 | 1.10 | 0.47 | 0.52 | 0.05 | 3 |
| D B + altitude | 44 | 8000 | 1.74 | 22.8 | 21.1 | 11.4 | 1.07 | 0.45 | 0.45 | **0.31** | 3 |
| E B + 8K uzak | 39 | 8000 | 1.71 | 26.4 | 24.7 | **13.9** | 1.23 | 0.59 | 0.49 | 0.07 | **8** |
| F E + yakın zoom | 42 | 8000 | **4.30** | 24.2 | 19.9 | 12.5 | **3.88** | 1.36 | 1.43 | 0.06 | 8 |
| F-dpr1 | 42 | 8000 | 4.32 | 24.2 | 19.9 | 12.5 | 3.89 | 1.40 | 1.52 | 0.07 | 8 |

### 3b. Sonra (SwiftShader headless, cache + radar origin)

`obs=41,29` senaryo C’de radar taramasını gerçekten açar. FPS/interval/GPU SwiftShader; CPU aşamalarına bak.

| Senaryo | FPS | N | CPU total | radarAvg | fovNames | getObjectByName | updateMatrixWorld | localToWorld | updateSatellites | textures |
|---------|-----|---|-----------|----------|----------|-----------------|-------------------|--------------|------------------|----------|
| A ISS black uzak | 4 | 21 | 1.65 | 0.03 | 0.15 | 0 | 0 | 0.08 | 0.08 | 4 |
| B Starlink black uzak | 3 | 8000 | 1.67 | 0 | 0.47 | 0 | 0 | 0.27 | 0.17 | 3 |
| C B + radar + obs | 3 | 8000 | 2.87 | **0.93** | 0.30 | 0 | 0 | 0.07 | 0.17 | 7 |
| D B + altitude | 3 | 8000 | 2.43 | 0.03 | 0.37 | 0 | 0 | 0.20 | **1.03** | 3 |
| E B + 8K uzak | 3 | 8000 | 1.47 | 0 | 0.37 | 0 | 0 | 0.10 | 0.13 | **8** |
| F E + yakın zoom | 3 | 8000 | **3.27** | 0.03 | **2.13** | 0.07 | 0.13 | 0.27 | 0.13 | 8 |
| F-dpr1 | 3 | 8000 | 2.93 | 0 | 1.87 | 0.10 | 0.03 | 0.37 | 0.17 | 8 |

Sonuç: Rank 1 (`getObjectByName` + `updateMatrixWorld` × N) kapandı (~0 ms). FOV B 1.13 → 0.47 ms CPU. Radar origin açıkken `updateRadar` 0.93 ms. Yakın zoom FOV hâlâ en pahalı CPU (projeksiyon), world-position alt maliyeti yok.

---

## 4. Sıralı darboğazlar (ölçüme göre)

### Rank 1 — FOV isim `worldPositions` (her rAF) — uygulandı

**Önce:** Preview B’de `fovNames` 1.13 ms; `getObjectByName` 0.48 + `updateMatrixWorld` 0.49. Interactive DEV 5.84 ms FOV.

**Sonra:** `resolveEarthPickGroup`; `updateEarth` `updateMatrixWorld` bir kez. Headless B: isim/matris ~0, `fovNames` 0.47, `localToWorld` 0.27.

**Dosya:** `earth/createEarth.ts`, `hooks/useHoverNameLabel.ts` `writeWorldPositionsBatch`, `Satellites.ts` `readSatelliteWorldPosition`.

### Rank 2 — 8K uncompressed textures (GPU + bellek)

**Ölçüm:** Black → 8K: `textures` 3 → 8; GPU 11.4 → 13.9 ms; FPS 44 → 39; `interval` 22.9 → 26.4. Yakın zoom GPU’yu artırmadı (F 12.5 vs E 13.9) — overdraw hipotezi bu koşuda doğrulanmadı. Fill-rate (`dpr`) headless’te ayrılamadı.

**Neden:** 8192² JPEG GPU’da RGBA. KTX2 yok.

**Öneri:** KTX2/Basis. Byte-VRAM Task Manager’da ayrıca bak.

**Öncelik:** P1 GPU / bellek. Interactive 8K + FOV CPU birlikte 60 Hz’i keser.

### Rank 3 — Altitude renk × N

**Ölçüm:** `updateSatellites` B 0.05 ms → D 0.31 ms. Hâlâ küçük; 8000’de görünür.

**Öneri:** İrtifa rengini worker aralığına kıs veya `colorNode`’da hesapla. Tam GPU lerp (konum) B’de 0.05 ms — ertele.

**Öncelik:** P2.

### Rank 4 — Radar tarama — uygulandı

**Önce:** Origin varken her rAF N× world dönüşümü + in-range Az/El. Eski C origin set etmediği için ~0 ms görünüyordu.

**Sonra:** `obs=lat,lng` + `tool=radar`. Local-space 2000 km eleme; dünya dönüşümü yalnızca kılavuz çizgileri (≤16); Az/El yalnızca liste yayınında (250 ms, ≤512). C: `updateRadar` 0.93 ms @ 8000.

### Rank 5 — `clientWidth` / `clientHeight` her rAF

Ölçülmedi (küçük). Resize’da cache.

---

## 5. Radar notu — doğruluk vs performans

`MAX_RESULTS` 512 nearby kaybını giderir; 8’e çekmek regresyon. Az/El’i `LIST_REFRESH_MS` + max 512 satıra almak CPU; liste cap’i değil.

---

## 6. Zaten iyi olanlar (dokunma)

- Instanced sat sprite + gizli pick `Points`.
- All-orbits tek `LineSegments`, cap 500.
- Varsayılan grup ISS / `stations`.
- rAF hover ile yeniden bağlanmıyor.
- `MAX_PIXEL_RATIO` 1.5; `?dpr=` yalnızca measurement.
- Dünya dokuları black’te 1×1; 8K seçilince yüklenir.
- `syncSceneTime` rAF’ta `setState` değil.
- FOV sprite havuzu 40; pahalı olan tarama.
- `trackTimestamp` yalnızca `DEVELOPER_TOOLS`.

---

## 7. Önerilen uygulama sırası

1. EarthPickGroup matrix bir kez + FOV/radar world-position (rank 1) — **yapıldı**.
2. Radar local mesafe + Az/El liste yayınında; origin’li Starlink ölçümü — **yapıldı**.
3. 8K → KTX2 (rank 2), headed Task Manager VRAM ile doğrula.
4. Canvas boyutu cache.
5. İrtifa rengi throttle (rank 3).
6. GPU lerp / kabuk birleştirme — ancak headed GPU `idle` hâlâ düşükse.

---

## 8. Nasıl ölçülür

- DEV veya production `?devtools=1` (shareable URL bu anahtarı korur). HUD Rendering: `frame interval`, `idle (GPU/vsync)`, `gpu (timestamp)` + aşama ağacı. 1 Hz `console.log('[perf]', …)` ve `window.__TOOLENMAP_PERF__`.
- Senaryo URL’leri (measurement-only: `layer`, `color`, `dpr`, `obs`):

```
?devtools=1&lat=20&lng=40&z=3.5
?devtools=1&groups=starlink&lat=20&lng=40&z=3.5
?devtools=1&groups=starlink&tool=radar&obs=41,29&lat=20&lng=40&z=3.5
?devtools=1&groups=starlink&color=altitude&lat=20&lng=40&z=3.5
?devtools=1&groups=starlink&layer=8k&lat=20&lng=40&z=3.5
?devtools=1&groups=starlink&layer=8k&lat=20&lng=40&z=1.05
?devtools=1&groups=starlink&layer=8k&dpr=1&lat=20&lng=40&z=1.05
```

- Headless: `vite preview` + `node frontend/scripts/measure-perf.mjs` (backend :5001).
- Hedef (karşılandı): Starlink + radar açıkken FOV `worldPositions` karede bir kez matrix; nearby 8’e inmesin.

---

## 9. Bilinçli olarak dışarıda bırakılanlar

- Worker SGP4 WASM / vektörizasyon.
- `MAX_VISIBLE_SATELLITES` 8000 **instance** tavanını büyütmek (yükleme tavanı ayrı: `MAX_LOADED_SATELLITES` 20000; seçim `satelliteLod.ts`).
- MSAA / pixel ratio kalite kademesi (headless fill-rate ayrılmadı).
- All-orbits 500 cap.
- 8K streaming (KTX2 ayrı).

---

## 10. Uygulayıcı için dosya haritası

| İş | Giriş noktası |
|----|----------------|
| rAF sırası | `frontend/src/components/Map/ThreeScene/index.tsx` — `animate` |
| Timing | `perfSnapshot.ts`, `gpuTimestamp.ts`, `ui/DeveloperToolsHud.tsx` |
| Measurement query | `frontend/src/debugQuery.ts` (`devtools`, `dpr`, `layer`, `color`, `obs`) |
| Headless runner | `frontend/scripts/measure-perf.mjs` |
| FOV isimler | `hooks/useHoverNameLabel.ts` |
| World dönüşümü | `earth/createEarth.ts` — `earthPickGroupLocalToWorld` |
| Radar CPU | `hooks/useRadar.ts` |
| Interpolasyon + LOD compact | `hooks/useSatellites.ts`, `satelliteLod.ts` |
| Worker | `frontend/src/workers/satellite.worker.ts` |
| Caps | `frontend/src/config.ts`, `shared/constants.json` |

Mimari bellek: `PMAP.md`.
