> Historical engineering notes. These notes contain superseded assumptions and environment-specific measurements. Use the [current guide](../performance.md) for supported instructions.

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

### Rank 1b — FOV isim taraması her rAF — uygulandı (2026-08-28)

Rank 1 world-position maliyetini kaldırdı ama **taramanın kendisi** (N uydu projeksiyon + daire içi cull) hâlâ her karedeydi; F senaryosunda `fovNames` 2.13 ms ile en pahalı CPU aşamasıydı.

**Uygulanan:**

1. **Cadence.** Tarama `SATELLITE.FOV_NAME_SCAN_INTERVAL_MS` 80 ms (12.5 Hz). Neden 80: `FADE_MS` 180'den kısa, yani daireye giren bir uydu bir fade tamamlanmadan adlanır; 60 Hz'e göre tarama sayısı ~1/5. Sprite pozisyonları her karede yazılmaya devam ediyor (≤40 slot), o yüzden etiketler takılmıyor — throttle edilen *hangi uydunun ad alacağı*, *nereye çizileceği* değil. `satelliteDataRef` kimliği değişince (LOD reselect) tarama zorlanır ve slot indeksleri her karede NORAD ile doğrulanır, böylece bayat indeks yanlış uyduyu etiketleyemez.
2. **Uzak kamera bastırma.** `camera.position.length() > SCENE.INITIAL_CAMERA_DISTANCE × FOV_NAME_SUPPRESS_OPENING_DISTANCE_FACTOR` (1 → 3.5 yarıçap açılış çerçevesi) iken tarama hiç çalışmaz. Gerekçe: o mesafede küre daireyi dolduruyor, dolayısıyla nüfuslu her grup zaten 40 tavanını patlatıyor — tarama yalnızca bunu keşfetmek için ödeniyordu. Histerezis `FOV_NAME_SUPPRESS_DISTANCE_HYSTERESIS` 0.05. Yeni bir mesafe sabiti icat edilmedi; mevcut açılış çerçevelemesi referans alındı. POV host'ları yüzeye yakın (gözlemci ~1.005, LEO nadir ~1.08 yarıçap) olduğu için birinci şahıs adlarını korur.

**Beklenen etki:** uzak varsayılan görünümde `fovNames` neredeyse tamamen kalkar; yakın zoomda kalan maliyet ~1/5'e iner. Ölçüm HUD'un yeni **throttled work** tablosundan (`fovNameScan`: ms/run + runs/s) okunur.

**Dosya:** `hooks/useHoverNameLabel.ts`, `config/satellite.ts`.

### Rank 4b — Radar tahsis + top-K + cadence ayrımı — uygulandı (2026-08-28)

**Önce:** her karede 8000 tarama; `scanHits.slice(0, hitCount)` yeni dizi + tüm listenin karşılaştırıcılı `sort`'u; her yayında ≤512 satır nesnesi; `writeRadarGuideLines(mesh, [], 0)` boş dizi literalleri; halka görsel ölçeği her kare.

**Sonra:**

1. **Sabit tamponlar.** Aday indeksleri `Uint32Array(MAX_VISIBLE_SATELLITES)`, mesafe kareleri `Float32Array` (uydu indeksiyle anahtarlı), Az/El `Float32Array(MAX_RESULTS)`, `RadarGuideLine` havuzu (16) — hepsi modül düzeyinde, cap'lerden boyutlandırılmış. rAF yolunda tahsis kalmadı.
2. **Top-K.** Tam sıralama yerine `satelliteLod.ts`'ten **paylaşılan** `nthElementByDistance` quickselect'i (K = `MAX_RESULTS` 512), ardından yalnızca K sıralanır. İkinci bir seçim algoritması yazılmadı. Kararlılık: karşılaştırıcı **mesafe, sonra NORAD**, yani eşit menzilli satırların HUD sırası yayınlar arasında titremez.
3. **Cadence ayrımı.** Liste + Az/El yayını `LIST_REFRESH_MS` 250; en-yakın küme taraması ve halka/dash görsel ölçeği `SCAN_REFRESH_MS` 33 (~30 Hz); kılavuz çizgi **geometrisi her kare**. Ayrım şu ilkeye dayanıyor: kılavuz uçları canlı uydu konumlarını takip etmek zorunda (yoksa ışın uydunun yanında kalır) ve `dashOffset` akışı duvar saatinde pürüzsüz olmalı, ama *hangi* 16 uydunun ışın alacağı 33 ms bayat olabilir — bu bir dash çizgisinde görünmez. Görsel ölçek annulus geometrisi yeniden yazdığı için liste cadence'ı dolly sırasında basamaklı görünürdü, tarama cadence'ı görünmüyor.
4. **React sınırı.** Fingerprint önce tarama tamponlarından üretilir; değişmediyse hiçbir şey tahsis edilmez. Değiştiyse ≤512 **değişmez** satır nesnesi üretilir. Paylaşılan mutable tampon + version sayacı bilinçli olarak reddedildi: satırlar React'in render ettiği DOM'un altında sessizce değişirdi ve memoize edilmiş satırlar bayatlardı. Tahsis 4 Hz'te ve kare yolunda değil.

Dokümante edilmiş radar semantiği değişmedi: local-space Euclidean eleme, horizon culling yok, negatif elevation listede kalır, en-yakın-önce sıra, Az/El yalnızca yayında, kılavuzlar `GUIDE_SHOW_KM` altında `MAX_GUIDE_LINES` 16 ile sınırlı.

**Dosya:** `hooks/useRadar.ts`, `satelliteLod.ts` (quickselect export), `config/overlays.ts`.

### Rank 6 — POV yıldız alanı kare bütçesi — uygulandı (2026-08-31)

119.614 yıldızlı HYG kataloğu POV'ye eklendi. Naif yol (yıldız başına nesne, veya her karede yıldız başına precession + proper motion) ana thread'i tek başına doyururdu. Uygulanan bütçe:

1. **Tek draw call.** Bir `Sprite` + `PointsNodeMaterial`, `Satellites.ts` ile aynı TSL instanced-attribute deseni. Pozisyon / renk / boyut üç `InstancedBufferAttribute`; sprite ya da mesh üretilmiyor.
2. **Magnitude LOD `points.count` ile.** Snapshot magnitude sıralı geldiği için görünür sayı ikili aramayla (`starCountBrighterThan`) bulunur ve yalnızca çizim aralığı değişir — geometri yeniden kurulmaz. Tavan `MAX_RENDERED_STARS` 45.000; `MAX_LIMITING_MAGNITUDE` bu bütçe yüzünden 9 değil **8**, varsayılan 6.5 (~9.100 yıldız).
3. **Kare başına iki yazma.** Her karede yalnız grup `position` (göze taşıma, parallax'ı sıfırlar) ve grup `quaternion` (equator-of-date) güncellenir; rotasyon rigid olduğu için yıldız başına iş değildir. Pozisyon tamponu **yalnız epoch `PROPER_MOTION_REBUILD_DAYS` kadar kaydığında** yeniden yazılır — hızlandırılmış sahne saatinde bile per-frame 119k trigonometri yok. Kare yolunda tahsis yok (modül düzeyi scratch).
4. **Picking hover'a girmez.** Açısal göksel picker yalnız click'te ve yalnız çizili slotlar üzerinde çalışır; 100 ms hover taraması yıldızlara hiç dokunmaz. Kazanan slot dışında kimse horizon/Az-Alt hesabı ödemez.
5. **Geç indirme.** ~3 MB snapshot yalnız POV'ye girildiğinde ve Stars açıkken indirilir; Home modunda hiç istenmez ve GPU'ya hiç yüklenmez.

**Dosya:** `sky/createStarField.ts`, `hooks/useCelestialSky.ts`, `config/stars.ts`, `utils/starCatalogSnapshot.ts`.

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
2b. FOV tarama throttle + uzak-kamera bastırma (rank 1b) — **yapıldı**.
2c. Radar sabit tampon + top-K + cadence ayrımı (rank 4b) — **yapıldı**.
3. 8K → KTX2 (rank 2), headed Task Manager VRAM ile doğrula.
4. Canvas boyutu cache.
5. İrtifa rengi throttle (rank 3).
6. GPU lerp / kabuk birleştirme — ancak headed GPU `idle` hâlâ düşükse.

---

## 8. Nasıl ölçülür

- DEV veya production `?devtools=1` (shareable URL bu anahtarı korur). HUD Rendering: `frame interval`, `idle (GPU/vsync)`, `gpu (timestamp)` + aşama ağacı, altında **throttled work** tablosu (`fovNameScan` / `radarScan` / `radarListPublish`: son çalışma ms, ms/run, kare payı %, satır etiketinde runs/s). Kare başına ortalama, saniyede 12 kez çalışan bir aşamayı "0 ms" gibi gösterirdi; hiç çalışmayan iş `—` okur, `0.00` değil. 1 Hz `console.log('[perf]', …)` ve `window.__TOOLENMAP_PERF__` (`fovNameScanHz` / `radarScanHz` / `*MsPerRun` alanları dâhil).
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
