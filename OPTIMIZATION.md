# ToolenMap — Ön uç performans raporu

Tarih: 2026-08-25.  
Kaynak: kod incelemesi + ölçüm. Developer Tools HUD (`perfSnapshot.ts`) rAF CPU aşamaları, FOV alt kırılımı, `frame interval` / `idle`, WebGPU timestamp query.  
Radar listesinin 8 satırdan 512’ye çıkarılması ayrı bir **doğruluk** düzeltmesidir; rAF önerileriyle karıştırılmamalıdır.

---

## 1. Amaç ve kapsam

### Ne ölçüldü

İki ortam:

1. **Interactive DEV HUD** (kullanıcı, ~2026-08-25): Starlink ölçeğinde `total` 6.38 ms, `updateHoverNameLabel` 5.84 ms (%91.6). `worldPositions` 5.48 ms; `getObjectByName` 2.25 ms + `updateMatrixWorld` 2.98 ms. `updateSatellites` / `updateRadar` ~0. Interval ve GPU timestamp bu oturumda yoktu.
2. **Production preview** (`vite build` + `vite preview`, Chrome headless, 1440×900, `?devtools=1`, sabit kamera `lat=20&lng=40`). Senaryo A–F, her biri ~5 s settle + 30 s örnek. GPU timestamp query açık (`trackTimestamp`).

### Ne ölçülmedi

- Chrome Task Manager GPU Memory (MB). `renderer.info.memory` yalnızca doku/geometri **sayısı**.
- Radar O(N) tarama: senaryo C’de origin set edilmedi; `updateRadar` ~0.01 ms kaldı (kapalı yol).
- Fill-rate (`dpr=1` vs 1.5): headless `devicePixelRatio` zaten 1; F ve F-dpr1 aynı.

---

## 2. Mimari özet

Tek `renderer.setAnimationLoop(animate)`; bağımlılık `isSceneReady`. Sıra: `updateSatellites` → Earth GMST → follow → orbit pivot → radar → selection ring → `controls.update` → orbit look → FOV isimler → `renderer.render`.

Uydu konumları worker’da 1 Hz SGP4; ana thread interpolasyon + instanced sprite. All-orbits tek `LineSegments`. Earth 8K JPEG lazy.

---

## 3. Ölçüm matrisi (production preview)

Kamera uzak: `z=3.5`. Yakın: `z=1.05`. Avg ms, 1 Hz HUD penceresi.

| Senaryo | FPS | N | CPU total | interval | idle | GPU | fovNames | getObjectByName | updateMatrixWorld | updateSatellites | textures |
|---------|-----|---|-----------|----------|------|-----|----------|-----------------|-------------------|------------------|----------|
| A ISS black uzak | 45 | 21 | 0.46 | 22.5 | 22.1 | 10.7 | 0.07 | 0.02 | 0.03 | 0.00 | 3 |
| B Starlink black uzak | 44 | 8000 | 1.60 | 22.9 | 21.3 | 11.4 | 1.13 | 0.48 | 0.49 | 0.05 | 3 |
| C B + radar URL | 43 | 8000 | 1.52 | 23.4 | 21.9 | 11.4 | 1.10 | 0.47 | 0.52 | 0.05 | 3 |
| D B + altitude | 44 | 8000 | 1.74 | 22.8 | 21.1 | 11.4 | 1.07 | 0.45 | 0.45 | **0.31** | 3 |
| E B + 8K uzak | 39 | 8000 | 1.71 | 26.4 | 24.7 | **13.9** | 1.23 | 0.59 | 0.49 | 0.07 | **8** |
| F E + yakın zoom | 42 | 8000 | **4.30** | 24.2 | 19.9 | 12.5 | **3.88** | 1.36 | 1.43 | 0.06 | 8 |
| F-dpr1 | 42 | 8000 | 4.32 | 24.2 | 19.9 | 12.5 | 3.89 | 1.40 | 1.52 | 0.07 | 8 |

Karar kuralı (preview): her senaryoda `total` ≪ `interval` ve `idle` büyük. Headless vsync ~22–26 ms (~40–45 Hz). GPU 11–14 ms, CPU 0.5–4.3 ms. Frame bütçesinin çoğu GPU + vsync; CPU sıcak yolu yine FOV isim taraması.

Interactive DEV’de aynı FOV yolu 5.8 ms (preview B’deki 1.1 ms’nin ~5×’i) — DPR 1.5, HUD açık, headed GPU. 6.4 ms CPU + ~11 ms GPU 16.7 ms’lik 60 Hz bütçesini aşabilir.

---

## 4. Sıralı darboğazlar (ölçüme göre)

### Rank 1 — FOV isim `worldPositions` (her rAF)

**Ölçüm:** Preview B’de `fovNames` 1.13 / 1.60 ms CPU. F’de 3.88 / 4.30 ms (yakın zoom, daha az oklüzyon → daha çok aday dönüşümü). Interactive DEV: 5.84 / 6.38 ms, bunun 5.23 ms’si `getObjectByName` + `updateMatrixWorld`. `localToWorld` 0.18 ms.

**Neden:** `earthPickGroupLocalToWorld` her uydu için `scene.getObjectByName` + `earthGroup.updateMatrixWorld()`. Matris kare boyunca sabit; `updateEarth` zaten bir kez günceller.

**Dosya:** `hooks/useHoverNameLabel.ts` `collectFovNameLabels`; `earth/createEarth.ts` `earthPickGroupLocalToWorld`; `Satellites.ts` `readSatelliteWorldPosition`.

**Öneri:** EarthPickGroup’u karede bir kez çöz; `updateMatrixWorld` bir kez; döngüde yalnızca `applyMatrix4` / `localToWorld`. Radar taraması aynı helper’ı kullanıyor — origin varken ikinci kopya (bu koşuda doğrulanmadı).

**Öncelik:** P0.

### Rank 2 — 8K uncompressed textures (GPU + bellek)

**Ölçüm:** Black → 8K: `textures` 3 → 8; GPU 11.4 → 13.9 ms; FPS 44 → 39; `interval` 22.9 → 26.4. Yakın zoom GPU’yu artırmadı (F 12.5 vs E 13.9) — overdraw hipotezi bu koşuda doğrulanmadı. Fill-rate (`dpr`) headless’te ayrılamadı.

**Neden:** 8192² JPEG GPU’da RGBA. KTX2 yok.

**Öneri:** KTX2/Basis. Byte-VRAM Task Manager’da ayrıca bak.

**Öncelik:** P1 GPU / bellek. Interactive 8K + FOV CPU birlikte 60 Hz’i keser.

### Rank 3 — Altitude renk × N

**Ölçüm:** `updateSatellites` B 0.05 ms → D 0.31 ms. Hâlâ küçük; 8000’de görünür.

**Öneri:** İrtifa rengini worker aralığına kıs veya `colorNode`’da hesapla. Tam GPU lerp (konum) B’de 0.05 ms — ertele.

**Öncelik:** P2.

### Rank 4 — Radar Az/El × N

Kod: `useRadar` origin varken her rAF `readSatelliteWorldPosition` + Az/El. **Bu matriste doğrulanmadı** (C origin yok). Interactive DEV’de radar da ~0. Rank 1 ile aynı helper; o düzeltme radar yolunu da keser.

**Öncelik:** P0 kod riski, ölçüm bekliyor.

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

1. EarthPickGroup matrix bir kez + FOV/radar `readSatelliteWorldPosition` döngü dışı (rank 1).
2. Radar: local mesafe, Az/El liste yenilemesinde; origin’li Starlink ile tekrar ölç.
3. 8K → KTX2 (rank 2), Task Manager VRAM ile doğrula.
4. Canvas boyutu cache.
5. İrtifa rengi throttle (rank 3).
6. GPU lerp / kabuk birleştirme — ancak FOV CPU düştükten sonra GPU `idle` hâlâ düşükse.

---

## 8. Nasıl ölçülür

- DEV veya production `?devtools=1` (shareable URL bu anahtarı korur). HUD Rendering: `frame interval`, `idle (GPU/vsync)`, `gpu (timestamp)` + aşama ağacı. 1 Hz `console.log('[perf]', …)` ve `window.__TOOLENMAP_PERF__`.
- Senaryo URL’leri (measurement-only: `layer`, `color`, `dpr`):

```
?devtools=1&lat=20&lng=40&z=3.5
?devtools=1&groups=starlink&lat=20&lng=40&z=3.5
?devtools=1&groups=starlink&tool=radar&lat=20&lng=40&z=3.5
?devtools=1&groups=starlink&color=altitude&lat=20&lng=40&z=3.5
?devtools=1&groups=starlink&layer=8k&lat=20&lng=40&z=3.5
?devtools=1&groups=starlink&layer=8k&lat=20&lng=40&z=1.05
?devtools=1&groups=starlink&layer=8k&dpr=1&lat=20&lng=40&z=1.05
```

- Hedef: Starlink + radar açıkken FOV `worldPositions` karede bir kez matrix; nearby 8’e inmesin.

---

## 9. Bilinçli olarak dışarıda bırakılanlar

- Worker SGP4 WASM / vektörizasyon.
- `MAX_VISIBLE_SATELLITES` 8000’i büyütmek.
- MSAA / pixel ratio kalite kademesi (headless fill-rate ayrılmadı).
- All-orbits 500 cap.
- 8K streaming (KTX2 ayrı).

---

## 10. Uygulayıcı için dosya haritası

| İş | Giriş noktası |
|----|----------------|
| rAF sırası | `frontend/src/components/Map/ThreeScene/index.tsx` — `animate` |
| Timing | `perfSnapshot.ts`, `gpuTimestamp.ts`, `ui/DeveloperToolsHud.tsx` |
| Measurement query | `frontend/src/debugQuery.ts` (`devtools`, `dpr`, `layer`, `color`) |
| FOV isimler | `hooks/useHoverNameLabel.ts` |
| World dönüşümü | `earth/createEarth.ts` — `earthPickGroupLocalToWorld` |
| Radar CPU | `hooks/useRadar.ts` |
| Interpolasyon | `hooks/useSatellites.ts` |
| Worker | `frontend/src/workers/satellite.worker.ts` |
| Caps | `frontend/src/config.ts` |

Mimari bellek: `PMAP.md`.
