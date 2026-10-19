> Historical engineering notes. These notes contain superseded assumptions and environment-specific measurements. Use the [current guide](../api.md) for supported instructions.

# ToolenMap — Backend analiz raporu

Tarih: 2026-08-26.
Kapsam: `backend/` (Express API), PostgreSQL şema (`database/schema.sql`), TLE yazıcı (`database_generator/`), Docker stack (`docker-compose.yml`: Postgres + API).
İlgili: üretim checklist ve ürün vizyonu → [`PRODUCTION.md`](../../PRODUCTION.md). Bu dosya backend’in mimari / güvenlik / operasyon fotoğrafıdır.

## Özet karar

Backend, harita SPA’sına **okuma-ağırlıklı bir katalog + kaba GeoIP** sunar. Harita API’sinde kimlik yok; admin panel ayrı SPA (`panel/`) + env şifre + HMAC cookie. SGP4 tarayıcıda.

Hâlâ zayıf olanlar: **TLE tazeliğinin operatör cron’una bağlı olması**, **ağır `group=all` sorguları**, **`epoch_date` TEXT tipi**, **varsayılan DB şifresi**, **yapılandırılmış log / graceful shutdown**. Bunlar ürünü durdurmaz; production yükü ve ticari API iddiası için borçtur.

## Rol

```
SPA / proxy
    GET /health
    GET /api/satellite/list|groups|get
    GET /api/geoip
    POST/GET /api/admin/*   (panel cookie)
        → Express
            → PostgreSQL (TLE katalog)
            → geoip-lite
database_generator (cron)
    Celestrak GP → aynı PostgreSQL
panel/  static /panel/  (nginx; not the map bundle)
```

Backend **yörünge propagate etmez**. TLE satırları ve orbital alanlar JSON ile gider; `satellite.js` worker frontend’de çalışır. Bu bilinçli ayrım: 8000 sat için sunucu CPU’sunu rAF’a taşımaz; bedeli TLE’nin herkese açık API’de görünmesidir (kamu veri — gizlilik değil, kota/bant genişliği konusu).

## Dizin ve bağımlılıklar

| Yol | Görev |
|-----|--------|
| [`backend/Dockerfile`](../../backend/Dockerfile) | API image (context repo root: `shared/` + `backend/`) |
| [`backend/docker-entrypoint.sh`](../../backend/docker-entrypoint.sh) | `knex migrate:latest` then `node server.js` |
| [`backend/server.js`](../../backend/server.js) | Boot, listen, `/health`, `/api` mount |
| [`backend/src/httpSecurity.js`](../../backend/src/httpSecurity.js) | Trust proxy, helmet, CORS, rate-limit factory |
| [`backend/knexfile.js`](../../backend/knexfile.js) | Knex client/connection; `npm run migrate` |
| [`backend/migrations/`](../../backend/migrations/) | Şema (ilk dosya = `database/schema.sql` DDL, `IF NOT EXISTS`) |
| [`backend/src/dbConfig.js`](../../backend/src/dbConfig.js) | `DATABASE_URL` / `POSTGRES_*` çözümü |
| [`backend/src/db.js`](../../backend/src/db.js) | Knex instance + `destroy` |
| [`backend/src/routes/api.js`](../../backend/src/routes/api.js) | Rota + limit katmanları |
| [`backend/src/adminSession.js`](../../backend/src/adminSession.js) | HMAC cookie `tm_admin`; `requireAdminSession` |
| [`backend/src/controllers/adminController.js`](../../backend/src/controllers/adminController.js) | login / logout / me / status |
| [`backend/src/controllers/satelliteController.js`](../../backend/src/controllers/satelliteController.js) | Liste / arama / grup / tek sat (Knex `distinctOn`) |
| [`backend/src/controllers/geoipController.js`](../../backend/src/controllers/geoipController.js) | Client-IP → lat/lng |
| [`backend/src/controllers/healthController.js`](../../backend/src/controllers/healthController.js) | DB ping + TLE yaşı |
| [`shared/constants.json`](../../shared/constants.json) | Cap’ler (frontend ile ortak) |
| [`database/schema.sql`](../../database/schema.sql) | Referans DDL; şema Knex migrate |
| [`database_generator/`](../../database_generator/) | Celestrak → Postgres yazıcı (`pg`, Knex değil) |
| [`panel/`](../../panel/) | Admin SPA (`base` `/panel/`); map bundle değil |

Runtime: Node (CommonJS), Express 5, Knex + `pg`, `cors`, `helmet`, `express-rate-limit`, `geoip-lite`, `dotenv`. TypeScript yok. Test script’i placeholder. Compose backend start: migrate + `node server.js`. Bare Node: `cd backend && npm run migrate`.

## HTTP yüzeyi

| Method | Path | Limit (prod) | Not |
|--------|------|--------------|-----|
| GET | `/` | yok | Düz metin “API is running” |
| GET | `/health` | yok | LB / uptime; 200 veya 503 |
| GET | `/api/satellite/list` | 120/dk genel + 60/dk sat | `group`, `q` |
| GET | `/api/satellite/groups` | aynı | Sidebar |
| GET | `/api/satellite/get` | aynı | `sat_id` veya `sat_name` |
| GET | `/api/geoip` | 120 + 20/dk | Sadece client IP |
| POST | `/api/admin/login` | 120 + 10/dk | `users` tablosu (scrypt); cookie |
| POST | `/api/admin/password` | 120 + 5/dk | Session **ve** mevcut şifre; cookie düşer |
| POST | `/api/admin/logout` | 120/dk genel | Cookie sil |
| GET | `/api/admin/me` | 120/dk genel | Session |
| GET | `/api/admin/status` | 120/dk genel | Session; health gövdesi |
| GET | `/api/stars/catalog` | 120/dk genel + star limiti | Binary snapshot; `ETag` + conditional request |
| GET | `/api/stars/search` | aynı | `q` (ad / HIP / HD / Bayer) |
| POST | `/api/admin/sync/stars` | 120/dk genel | Session; HYG v4.4 ingest tetikler |

`NODE_ENV=development` iken rate limit **skip**. Production’da `NODE_ENV=production` (veya development dışı) şart; aksi halde limitler kapalı kalır.

### Sözleşme (frontend)

- Liste: `{ satellites: RawSatelliteData[] }`; aramada ek `total`.
- Kolon alias’ları çift tırnaklı (`"OBJECT_NAME"`, `"NORAD_CAT_ID"`, …) — PostgreSQL lowercase fold’u kırmaz.
- Caps: `MAX_VISIBLE_SATELLITES=8000`, `SEARCH_RESULT_LIMIT=100`, `SEARCH_QUERY_MIN_LENGTH=2`, `DEFAULT_GROUP_NAME=stations`, `GROUP_QUERY_ALL=all` (`shared/constants.json`).
- Grup filtresi: en fazla 32 isim; `group=all` → tüm katalogdan distinct, sonra LIMIT 8000.
- TLE: `line1` / `line2` her satırda (varsa).

### Yıldız kataloğu (HYG v4.4)

Uydu hattından tamamen ayrı, **tek seferlik / nadir** bir ingest. Panelden Sync Hub → "HYG Star Catalog" kartıyla, ya da CLI ile çalıştırılır:

```bash
npm run migrate           # 20260831140000_stars: stars + star_catalog_meta
npm run sync:stars        # indir + checksum doğrula + transaction içinde upsert
```

Kaynak URL ve SHA256 `src/ingestion/hygCatalogClient.js` içinde sabittir; Codeberg'de dosya git-LFS altında olduğu için **`/media/` endpoint'i** kullanılır (`/raw/` 133 baytlık pointer döndürür). Checksum veya gzip doğrulaması düşerse ingest hiç yazmadan durur — mevcut `stars` tablosu bozulmaz. `star_catalog_meta` sürüm / checksum / satır sayısı / lisans / tamamlanma zamanını tutar ve `GET /api/admin/status` bunları raporlar.

`GET /api/stars/catalog` magnitude sıralı, şema sürümlü binary snapshot döndürür; katalog değişmediği sürece yeniden serialize edilmez (metin yanıtları için olan `catalogResponseCache.js` **değil**, binary-safe ayrı bir cache). Format sabitleri `shared/constants.json` `STAR_CATALOG` altındadır ve frontend decoder ile paylaşılır. Veri **CC BY-SA 4.0** (Astronexus HYG) — kod lisansından bağımsız; türetilmiş snapshot aynı lisansla dağıtılır.

## Veri modeli

Flattened şema: bir satellit satırı = bir `(catalog_number, group_name)`. Aynı NORAD birden fazla grupta ayrı satır.

```
categories 1──* groups 1──* satellites
groups / satellites ── sync_history (yazıcı logu)
```

İndeksler: `catalog_number`, `group_name`. Unique: `(catalog_number, group_name)`.

**Liste semantiği:** `DISTINCT ON (catalog_number) … ORDER BY catalog_number, id DESC` — katalog başına en yeni satır (en yüksek `id`). Çoklu grup seçiminde “hangi grubun satırı kazanır” = o NORAD için en son insert/update’lenen satır; frontend’de `GROUP_NAME` buna bağlı.

### Dikkat: `epoch_date TEXT`

Şemada `epoch_date` **TEXT**. Health’teki `MAX(epoch_date)` lexicographic / ISO string sıralamasına bağlı. Generator ISO yazıyorsa çoğu zaman işe yarar; tip tutarsızlığı veya kısmi string’ler `ageHours`’u yanıltır. İleride `TIMESTAMPTZ` (veya epoch saniye) + generated column daha doğru.

Health `ageHours`, `maxEpoch` ile `groupsLastUpdated` arasında “en taze” ISO’yu seçer. TLE epoch duvar saatinden ilerideyse (yaygın) **negatif age** görülebilir — “staleness” için asıl sinyal çoğu zaman `groupsLastUpdated` olmalı; ürün metriklerinde ayırmak iyi olur.

## Güvenlik durumu

### Yapılmış

- Listen varsayılan `127.0.0.1` (proxy arkası).
- `TRUST_PROXY=1` opt-in; aksi halde `X-Forwarded-For` yok sayılır.
- CORS: `CORS_ORIGINS` allowlist; boş = `origin: false` (same-origin proxy).
- Helmet (API): CSP/HSTS kapalı (SPA CSP Vite’de; HSTS proxy’de).
- Rate limit katmanlı.
- GeoIP: `?ip=` yok; yalnız `req.ip` / socket.
- SQL parametreli (Knex bindings; ILIKE `ESCAPE '!'`).
- 500 gövdeleri jenerik (`Internal server error`); stack client’a gitmez.

### Kalan riskler / borçlar

| Konu | Etki | Öneri |
|------|------|--------|
| Varsayılan `toolenmap:toolenmap` | Docker/dev sızıntısı | Production’da güçlü şifre; Postgres’i public bind etme |
| `docker-compose` `5432:5432` | Host’a DB açık | Prod’da yalnız internal network; port publish etme |
| `group=all` 8000 TLE JSON | CPU + bant + kota | Daha sıkı limit, cache, veya auth’lu “heavy” kota |
| `geoip-lite` veri yaşı | Yanlış / kaba konum | Periyodik paket güncelleme veya MaxMind resmi feed |
| Auth yok | Herkes katalog okur | Ücretsiz OK; Pro/API için API key / hesap |
| `GET /` bilgi | Düşük | Kapat veya 404 |
| Graceful shutdown yok | Deploy’da kesik istek | `SIGTERM` → `server.close` + `destroy()` (`db.js`) |
| Structured logging yok | Incident debug zor | request id + status + süre |

Tehdit modeli (bugün): kimlik avı / admin panel yok. Asıl saldırı **tarama + kota doldurma + ağır liste**. SQL injection birincil değil.

## Performans

- Pool: Knex/`pg` varsayılanları (max ~10). Tek process için yeterli; çok worker’da ayarla.
- `fetchUniqueSatellites(null, 8000)`: full distinct-on + limit — tablolar büyüdükçe pahalı. `idx_satellites_catalog` yardımcı; partial / covering index veya materialized “latest per catalog” view düşünülebilir.
- Arama: `ILIKE %term%` + `CAST(catalog_number AS TEXT)` — index-friendly değil; 100 limit kurtarır. İleride `pg_trgm` veya NORAD için sayısal path.
- `getGroups`: küçük tablo; sorun değil.
- Response compression (gzip/br) yok — reverse proxy’de açmak ucuz kazanç.
- Cache-Control yok — TLE dakikalar–saatler değişir; kısa `private, max-age=60` list için düşünülebilir (yanlış cache shareable URL’yi bozmaz; API ayrı).

## Operasyon

### Env (kök [`.env.example`](../../.env.example); bare Node also [`backend/.env.example`](../../backend/.env.example))

| Değişken | Anlam |
|----------|--------|
| `PORT` | API listen / publish, varsayılan 5001 |
| `HOST` | Bare Node listen; varsayılan `127.0.0.1`. Compose container always `0.0.0.0` |
| `API_BIND` | Compose host bind for published port; varsayılan `127.0.0.1` |
| `TRUST_PROXY` | `1` = proxy arkasında |
| `CORS_ORIGINS` | Virgüllü allowlist |
| `ADMIN_USER` / `ADMIN_PASSWORD` / `SESSION_SECRET` | Panel login; boşsa login 503, harita API açık. `ADMIN_PASSWORD` yalnız ilk seed; panelden şifre değişince canlı kimlik bilgisi sadece `users.password_hash` |
| `DATABASE_URL` veya `POSTGRES_*` | Host Node / generator: `127.0.0.1`. Compose backend: `postgres:5432` (servis adı) |
| `POSTGRES_DATA` | Compose host bind path (kök `.env`, varsayılan `./postgres_data`) |

Boot’ta Knex `SELECT 1` loglar; bağlantı kopuksa process **yine dinler**, satellit rotaları 500 döner. Health 503 verir — LB buna bakmalı.

### Postgres

- Compose: `postgres:16` + `backend` (build `backend/Dockerfile`). Data bind `${POSTGRES_DATA:-./postgres_data}` (kök `.env`). Backend `depends_on` healthy Postgres; entrypoint migrate (`knex_migrations`) then listen.
- Generator host’tan aynı DB’ye yazar (`pg`, Knex değil); UPSERT. Cron: [`database_generator/crontab.example`](../../database_generator/crontab.example). Başarısız grupta `exitCode=1`.
- Yeni kolon/tablo: Knex migration. `database/schema.sql` referans dump.

### Önerilen production diyagramı

```
Internet → HTTPS proxy (sen)
              /        → frontend/dist
              /panel/  → html/toolenmap.lysep.com-panel  (Pablo sibling; map overwrite silmez)
              /api     → 127.0.0.1:PORT  (API_BIND)
         → compose: backend container (HOST 0.0.0.0)
         → compose: Postgres (hostname postgres)
         → cron: database_generator (host → POSTGRES_PORT)
```

Nginx (operator; `^~` static-cache regex’i çalmaz). Alias + `try_files` birlikte kırılır; named location:

```
location = /panel {
    return 301 /panel/;
}
location ^~ /panel/ {
    alias /usr/share/nginx/html/toolenmap.lysep.com-panel/;
    try_files $uri $uri/ @panel_spa;
}
location @panel_spa {
    rewrite ^ /panel/index.html last;
}
```

Cookie: `tm_admin` HMAC-SHA256, `HttpOnly; SameSite=Lax; Path=/`; `Secure` yalnızca `NODE_ENV=production`. `TRUST_PROXY=1` reverse proxy arkasında zorunlu.

## Kod kalitesi (backend)

Güçlü yanlar: ince yüzey, ortak constants, Knex query builder, güvenlik sabitleri isimli, controller/route ayrımı.

Zayıf yanlar:

- CommonJS + TS yok — frontend ile tip sözleşmesi elle (`RawSatelliteData`).
- `express.json()` mount edilmiş; tüm public rotalar GET — zararsız gürültü.
- Çift rate limit (router `use` + rota) bilinçli ama dokümante edilmeli (genel 120, sat 60 efektif “daha sıkı olan”).
- Health freshest seçimi TLE epoch ile sync zamanını karıştırır.
- Hata logları `console.error` — seviye / redaction yok.

## Ticari / ürün köprüsü

[`PRODUCTION.md`](../../PRODUCTION.md) vizyonu: ücretsiz harita + Pro/API. Backend bugün **ücretsiz katmanın tamamı**. Pro için doğal sunucu işleri:

1. Kota + API key (ağır list / arama).
2. TLE SLA (cron + health alert `groupsLastUpdated` yaşı).
3. Geçiş / AOS-LOS arama (worker’ı sunucuya almak — CPU maliyeti).
4. Hesap / kayıtlı gözlemci (henüz yok).

Bunlar obfuscation değil; **sunucuda kalan değer**.

## Checklist (backend odaklı)

### Operatör (kod dışı)

- [ ] HTTPS reverse proxy → `127.0.0.1:5001`
- [ ] `NODE_ENV=production`, güçlü Postgres şifresi, `TRUST_PROXY=1` (proxy varsa)
- [ ] `docker compose up -d --build` (migrate container start)
- [ ] `ADMIN_USER`, `ADMIN_PASSWORD`, `SESSION_SECRET` (panel)
- [ ] Nginx `/panel/` alias sibling dir (yukarıdaki snippet)
- [ ] Postgres public port kapalı; yedekleme
- [ ] TLE cron (`crontab.example`) + `/health` alert

### Yazılım (sonraki sprint adayları)

- [ ] `epoch_date` → `TIMESTAMPTZ` (yeni Knex migration; `schema.sql` senkron)
- [ ] Health: `syncAgeHours` vs `maxTleEpoch` ayrımı
- [ ] Graceful shutdown
- [ ] `group=all` için ayrı / daha sıkı limit veya ETag/cache
- [ ] Proxy’de gzip; isteğe kısa Cache-Control
- [ ] `GET /` kapat
- [ ] Structured request log
- [ ] (Pro) API key middleware

## Sonuç

Backend sade ve doğru yerde duruyor: **katalog servisi**, simülasyon motoru değil. Güvenlik iskeleti yerinde; production’ı kilitleyen şey Express eksikleri değil, **operasyon (proxy, DB sırrı, TLE cron)** ve ileride **ağır sorgu / kota**. Ticari katman buraya eklenecek — SPA’ya değil.
