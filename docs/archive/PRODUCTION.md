> Historical engineering notes. These notes contain superseded assumptions and environment-specific measurements. Use the [current guide](../deployment.md) for supported instructions.

# ToolenMap — Production öncesi rapor

Tarih: 2026-08-26.
Kapsam: frontend production build, backend API, güvenlik, kod gizleme, vizyon/ticari hizalama.
Kaynak: mevcut repo hali (deploy pipeline yok; inceleme kod ve yapılandırma üzerinden).

## Karar

**Herkese açık production’a henüz çıkılmamalı.** Ürün (sahne, radar, POV, paylaşılan görünüm) çalışır durumda; production’ı ayakta tutacak katman yok: HTTPS reverse proxy, rate limit, CORS allowlist, TLE yenileme otomasyonu, yasal atıf, gizlilik metni, hata izleme.

Bu rapor bir go/no-go listesidir. Kod gizleme, güvenlik değildir; aşağıda ikisi ayrı tutulur.

## Vizyon

Amaç üç ayaklı: herkesin işine yarayan bir uydu haritası, bunu yaparken öğrenmek, ve bunu sürdürmek için ticari bir omurga.

Bu üçü çelişmez. Çelişki, “kodu gizlersek hem güvenli hem ticari oluruz” varsayımındadır. Tarayıcıya giden her satır okunabilir. Rekabet avantajı minified JS değil: güncel TLE, hızlı sahne, radar/POV/gyro gibi araçlar, paylaşılan görünüm, güvenilir uptime, net lisans.

LYSEP markası zaten HUD’da (`powered by LYSEP`, `Authored by septillioner`). Production, bu markayı bir demo’dan bir ürüne çevirir.

Önerilen ürün çizgisi:

| Katman | Kim | Ne |
|--------|-----|----|
| Ücretsiz harita | herkes | ISS/istasyonlar, globe, seçili yörünge, paylaşılabilir URL, radar temel |
| Kayıtlı / Pro | meraklı, amatör, eğitim | daha fazla grup, geçiş uyarısı, geçmiş TLE, kayıtlı gözlemci |
| Ticari API / lisans | kurum, eğitim, entegrasyon | kota, SLA, white-label, veri yenileme garantisi |

Ücretsiz katman vizyonu taşır (yardım). Ücretli katman sizi besler. İkisini aynı build’de “JS’i karıştırarak” ayırmak çalışmaz; ayırım sunucu tarafında (hesap, kota, özellik bayrağı) yapılır.

## Mevcut mimari (production gözüyle)

```
tarayıcı  →  Vite SPA (React + Three.js WebGPU/WebGL2)
                 GET /api/*  (şimdilik Vite proxy → localhost:5001)
backend  →  Express 5, CORS *, SQLite readonly (TLE)
generator →  Celestrak GP, el ile / npm script
```

Production’da Vite dev server ve `vite preview` yok. Statik `frontend/dist` bir CDN/nginx arkasında durur; `/api` aynı origin’den reverse proxy ile backend’e gider. Gyro ve geolocation için **HTTPS zorunlu**.

### Frontend

- Build: `tsc -b && vite build`. Vite 7, React 19, Three r183.
- API tabanı: `VITE_API_BASE_URL` (örnek: `/api`). Production dosyası yok; yalnızca `.env.example` ve `.env.development`.
- Source map: Vite production varsayılanı `build.sourcemap: false`. `vite.config.ts` bunu kilitlemiyor.
- Minify: esbuild varsayılanı açık. `drop_console` yok.
- Debug: `DEBUG.PERF_LOG` yalnızca DEV. `DEBUG.DEVELOPER_TOOLS` production’da `?devtools=1` ile açılıyor; `window.__TOOLENMAP_PERF__` yazılıyor.
- Varsayılan katman `black` + vektör ülke çizgisi: ilk yüklemede 8K doku çekilmez. 8K dosyaları yine de `dist`’e kopyalanır (~36 MB).
- `index.html` ilk overlay metni hâlâ `Sahne`; React `LoadingScreen` `Scene` diyor. İlk boyamada dil kayması.

### Backend

- `cors()` origin kısıtı yok.
- `HOST` varsayılan `0.0.0.0`.
- Helmet, rate limit, `trust proxy`, CSP, health check yok.
- SQL parametreli; SQLite `readonly: true`. Enjeksiyon riski düşük.
- `GET /satellite/list` grup veya `all` ile en fazla 8000 satır, ham TLE (`line1`/`line2`) dahil.
- `GET /geoip?ip=` isteğe bağlı IP kabul ediyor; `X-Forwarded-For` ilk değere güveniyor.

### Veri

- `database_generator/celestrak.db` ~13.9 MB, son yazım 2026-08-24. Git’te yok (`*.db` ignore). Deploy’da dosya kopyalanmazsa API 500 döner.
- Celestrak çekimi 1 sn aralıklı; cron/systemd yok.
- `database_generator/REPORT.md` 2025-12-31 tarihli; DB daha yeni. Rapor otomatik güncellenmiyor.

### Hosting boşluğu

Dockerfile, nginx/Caddy, CI, health endpoint, log rotasyonu, yedekleme yok. Geliştirme tüneli (`cloudflared` → `:5173`) production değildir.

## Güvenlik

Sıra: önce gerçek risk, sonra kozmetik.

### P0 — production kapısını kapatır

1. **Açık CORS.** Her origin API’yi tarayıcıdan çağırabilir. Allowlist: kendi domain (+ `www` / preview).
2. **Rate limit yok.** `group=all` 8000 TLE JSON. Kota olmadan bant genişliği ve CPU (SQLite + JSON) tükenir. IP + rota başına limit; `all` için daha sıkı.
3. **`/geoip?ip=`.** Başkasının IP’sini sorgulayan bir geolocation proxy. Query `ip`’yi kaldır; yalnız güvenilir proxy’nin client IP’si. `trust proxy` yalnızca reverse proxy arkasında.
4. **HTTPS yoksa gyro/geolocation kırık.** HSTS + tek domain. HTTP LAN production sayılmaz.
5. **Sırlar frontend’de olamaz.** `VITE_*` bundle’a gömülür. API anahtarı, DB yolu, admin token yalnız sunucuda.

### P1 — ilk hafta

6. **Helmet + CSP.** `default-src 'self'`; img/texture; `connect-src` API origin; `worker-src blob:` (Vite worker); WebGPU/WASM için gerekli `unsafe-eval` / wasm-unsafe-eval’i ölçerek ekle — kör kopyalama Three’yi kırar.
7. **`?devtools=1` production’da.** Performans HUD + `window.__TOOLENMAP_PERF__`. Kapat veya paylaşılan olmayan bir sır (`?devtools=<token>`, sunucu/env). Ölçüm script’i (`measure-perf.mjs`) staging’de kalsın.
8. **Hata gövdesi.** `Database not available` iç durumu sızdırır. Dışarıda jenerik 500; içeride log.
9. **Statik hosting ayrı origin ise CORS + `VITE_API_BASE_URL`.** Yanlış URL ya boş katalog ya da tarayıcıda CORS hatası.

### P2 — ticari / uyumluluk

10. **Gizlilik.** Tarayıcı konumu ve GeoIP KVKK/GDPR kapsamına girer. Observer URL’de yok (iyi). Yine de politika + çerez/analitik kararı şart.
11. **Celestrak ve doku lisansları.** UI’da Celestrak atfı yok. Ticari kullanımda Celestrak şartları + Earth doku kaynağı (NASA / üçüncü parti) netleşmeden yayın riskli.
12. **Güvenlik başlıkları.** `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` (kamera yok; gyro `accelerometer`/`gyroscope`).

SQL enjeksiyonu ve auth bypass bu API’de birincil tehdit değil: okuma, parametreli, kimlik yok. Tehdit modeli: tarama, kota doldurma, GeoIP kötüye kullanımı, TLE toplu çekme, sahte `X-Forwarded-For`.

TLE’nin JSON’da olması sızıntı değil. SGP4 tarayıcıda (`satellite.worker.ts`); satır olmadan yörünge yok. Gizlemek için yörüngeyi sunucuya almak ürünü bozar (8000 sat, rAF).

## Kod gizleme

### Gerçek

SPA’da kaynak “gizlenmez”. Kullanıcı JS, worker, TLE, shader’ı alır. Obfuscator bunu zorlaştırır, imkânsız kılmaz. Three.js TSL, WebGPU, worker ve `satellite.js` üzerinde obfuscator sahneyi kırar veya kare süresini şişirir.

SGP4, TLE formatı, Celestrak grupları kamu. Gizlenecek “gizli formül” yok. Asıl iş: kamera/radar/HUD ve sahne performansı — bunlar da client’ta.

### Yapılacaklar (yeterli ve ucuz)

| Önlem | Neden |
|--------|--------|
| `build.sourcemap: false` (vite.config’de açıkça) | `.map` ile orijinal TS sızmasın |
| `esbuild.drop: ['console', 'debugger']` production | PERF/debug izi |
| `?devtools=1` kapalı | iç zamanlama yüzeyi |
| Hash’li dosya adları (Vite varsayılan) | cache + tahmin zorluğu |
| Sırlar yalnız sunucuda | asıl güvenlik |
| Ücretli özellik sunucuda | kopyalanamayan değer |
| LICENSE + ToS + atıf | yasal, teknik değil |

### Yapılmayacaklar

- `javascript-obfuscator` / `terser mangle` ekstra geçişi bu stack’te. Worker + TSL kırılır; kazanç düşük.
- JS’i tarayıcıda “şifrelemek”. Anahtar da tarayıcıda olur.
- SGP4’ü “gizlemek” için WASM. Performans için WASM ayrı konu; gizlilik sağlamaz.
- Source map’i “gizli URL”de tutmak. URL sızınca tüm kaynak çıkar. Gerekirse self-hosted error tool’a yükle, public `dist`’e koyma.

### Ticari koruma (obfuscation yerine)

1. Sunucu: TLE tazeleme, kota, hesap, ileride geçiş arama / uyarı.
2. Hız: 8K lazy, 8000 sat cap, radar yerel eleme — kopyalamak kolay, yakalamak zor.
3. Marka: LYSEP, domain, paylaşım URL’leri.
4. Lisans: kaynak git’te kalsa bile ticari kullanımı ToS ile sınırla. “Gizli JS” mahkemede işe yaramaz; lisans işe yarar.

Özet: minify + sourcemap kapalı + debug kapalı. Asıl kilit sunucu ve hukuk.

## Production checklist

### Bloke (bunlar olmadan yayınlama)

- [ ] HTTPS reverse proxy (Caddy / nginx / Cloudflare); frontend ve `/api` aynı sitede veya CORS allowlist — **operator**: sen kurarsın; uygulama kodu aynı-origin `/api` varsayar
- [x] `HOST=127.0.0.1` varsayılan (yalnız proxy); LAN/dev için `HOST=0.0.0.0` — `backend/.env.example`
- [x] CORS allowlist (`CORS_ORIGINS`); boş = same-origin only (`origin: false`)
- [x] Rate limit (`/satellite/list|groups|get` 60/dk, `/geoip` 20/dk, genel API 120/dk; `/health` muaf; `NODE_ENV=development` skip)
- [x] `/geoip?ip=` kaldırıldı; `TRUST_PROXY=1` ile `req.ip`
- [x] Production katalog: PostgreSQL (`DATABASE_URL`) + TLE yenileme (`database_generator`, `crontab.example`) — SQLite `sat.db` yok
- [x] `VITE_API_BASE_URL=/api` (`.env.production`); `npm run build` → `frontend/dist` (CDN/nginx `root` operator)
- [x] Gyro zaten `isSecureContext`; geolocation HTTP’de atlanıp GeoIP’ye düşer (`observerLocation.ts`) — HTTPS proxy doğrulaması operator
- [x] Celestrak + doku atfı + gizlilik (`/legal/attribution.html`, `/legal/privacy.html`, AttributionStrip)

### Güçlü öneri (ilk sprint)

- [x] `vite.config.ts`: `build.sourcemap: false`, production `esbuild.drop: ['console','debugger']`
- [x] Production’da Developer Tools kapalı (`?devtools=1` no-op; ölçüm için `VITE_ENABLE_DEVTOOLS=true`)
- [x] Helmet (API) + production HTML CSP (`transformIndexHtml`, yalnız `vite build`)
- [x] `GET /health` (Postgres + TLE yaşı)
- [x] `index.html`: `Scene`; description + OG
- [ ] 8K’yı Git LFS veya CDN’e al; repo klon şişmesin
- [ ] Sentry veya eşdeğeri (sourcemap private)
- [ ] Cloudflare (veya eşdeğer) WAF + bot limiti

### Bilinçli erteleme

- Kullanıcı hesabı: ücretsiz harita için şart değil; Pro için şart
- Yörüngeyi sunucuya taşımak: gizlilik kazancı yok, maliyet yüksek
- JS obfuscation
- Çok bölgeli API: tek PostgreSQL okuma ile idare eder; yazma cron tek kutuda kalsın

## Performans ve asset (production)

| Asset | Boyut | İlk yükleme |
|--------|--------|-------------|
| 8K (5 JPG, `src/assets/Textures`) | ~36 MB | Hayır — `black` varsayılan; 8K seçilince |
| 4K (`public/textures/planets`) | ~2.8 MB | 4K katman veya black city lights (`earth_night_4096.jpg`) |
| `countryOutlines.json` | ~247 KB | Evet — varsayılan `countrylines` |
| `celestrak.db` | ~14 MB | Sunucu; tarayıcıya binmez |
| Liste `stations` | az satır | Evet |
| Liste `all` / Starlink | ≤8000 TLE JSON | Grup seçilince |

8K import’ları `textureRegistry.ts` içinde statik. Vite URL’ye çevirir, JPEG’i JS’e gömmez; `dist/assets`’e hash’li kopyalar. Kullanıcı 8K’ya basmadıkça inmez. `dist` yine ~36 MB şişer; deploy ve yedekleme planı şart.

4K day ~512 KB: 4096 isimli ama ağır sıkıştırılmış. 8K day ~4.6 MB. Kalite farkı bilinçli; 4K’yı “düşük cihaz” profili olarak tut.

`MAX_PIXEL_RATIO` 1.5; `MAX_VISIBLE_SATELLITES` 8000. Production’da `?dpr=` / `?layer=` yalnız devtools açıkken. Devtools kapanınca bu kaçış da kapanır.

## Operasyon

Önerilen minimum:

```
Internet → Cloudflare (HTTPS, cache static, rate limit)
         → Caddy/nginx
              /        → frontend/dist
              /api     → 127.0.0.1:5001
         → node backend (readonly SQLite)
         → cron: database_generator (Celestrak 1 req/s kuralına uy)
```

- Statik: uzun cache (`index.html` hariç; JS/CSS/doku hash’li).
- API: cache kısa veya yok (TLE değişir). `Cache-Control: private, max-age=60` list için düşünülebilir.
- DB: generate atomik (yeni dosya + rename); okuyan process’i kısa restart veya `SAT_DB_PATH` swap.
- Log: access + 5xx; TLE yaşı `/health`’te.
- Yedek: `sat.db` + `dist`; sır değil, regeneratable.

Frontend `server.host: 0.0.0.0` ve `allowedHosts: ['.trycloudflare.com']` yalnız **dev**. Production Vite `server` kullanmaz.

## Ticari ve yasal notlar

- Celestrak: dağıtım ve ticari kullanım için güncel şartlara bak. UI atfı (`data from Celestrak`) ucuz, ihmal pahalı.
- `satellite.js`, Three.js: MIT; LICENSE’da tut.
- Earth dokuları: kaynak/lisans net değil. NASA Blue Marble türevi ise atıf; ticari kısıtlı paket ise değiştir.
- TLE kamu; “veriyi gizle” iddiası hem teknik hem hukuki olarak boş.
- KVKK: konum, IP→lat/lng. Politika + “Use my location” açık rızası.

## Önerilen sıra (kod yazmadan önce karar)

1. Domain + HTTPS + aynı origin `/api`.
2. CORS, rate limit, geoip sıkılaştırma, health.
3. TLE cron + deploy’da `sat.db`.
4. Vite production bayrakları (sourcemap, drop_console, devtools kapalı).
5. Atıf + gizlilik + OG.
6. Sonra ölç: Lighthouse değil, gerçek telefon (WebGL2, gyro, 4K vs black).

Obfuscation bu listede yok.

## Sonuç

ToolenMap, herkese açık bir gözlem aracı ve LYSEP için ticari bir yüzey olabilir. Production’ı durduran sahne kalitesi değil; ağ, kota, veri tazeleme, hukuk ve debug yüzeyi.

Kodu gizlemek güvenlik stratejisi değil. Minify edin, map atmayın, debug’ı kesin, sırları sunucuda tutun, ücretli değeri API’de tutun. Gerisini lisans, marka ve uptime taşır.
