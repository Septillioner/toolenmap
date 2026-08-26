# Celestrak Database Generator

Celestrak sitesindeki TLE (Two-Line Element) verilerini çekip PostgreSQL'e yazan Node.js uygulaması.

## Özellikler

- Celestrak'taki tüm grupları otomatik olarak çeker
- TLE verilerini parametrelere ayırır (inclination, eccentricity, vb.)
- Orijinal TLE satırlarını (line1, line2) saklar
- Grupları kategorilere göre organize eder
- Bir uydu birden fazla grupta olabilir (`catalog_number` + `group_name`)
- Sync geçmişi tutar
- Rate limiting ile Celestrak sunucusunu yormaz

## Veritabanı Şeması

Flattened şema `database/schema.sql` dosyasındadır. Docker ilk init ve generator aynı dosyayı kullanır.

1. **categories** — Kategori bilgileri (Weather, Communications, Navigation, vb.)
2. **groups** — Grup bilgileri (starlink, weather, gps-ops, vb.)
3. **satellites** — Uydu bilgileri, TLE parametreleri ve orijinal satırlar
4. **sync_history** — Senkronizasyon geçmişi

## Kurulum

PostgreSQL Docker ile çalışır (`docker-compose.yml` repo kökünde). Generator ve backend aynı veritabanına bağlanır.

```bash
# Repo kökünden Postgres'i başlat
docker compose up -d

# Bağımlılıkları yükle
npm install

# Veritabanını doldur
npm start
```

Bağlantı varsayılanı `postgresql://toolenmap:toolenmap@127.0.0.1:5432/toolenmap`.
`DATABASE_URL` veya `POSTGRES_*` ile override edilir (`.env.example`).

## Kullanım

```bash
npm run generate
```

Program çalıştığında:

1. Şemayı uygular (`CREATE TABLE IF NOT EXISTS`)
2. Tüm grupları sırayla çeker
3. Her grup için TLE verilerini parse eder
4. PostgreSQL'e yazar
5. Özet rapor gösterir

## TLE Parametreleri

- **catalog_number** — NORAD katalog numarası
- **name** — Uydu adı
- **classification** — Sınıflandırma (U=Unclassified, C=Classified, S=Secret)
- **intl_designator** — Uluslararası tanımlayıcı
- **epoch_date** — TLE epoch tarihi
- **inclination** — Yörünge eğimi (derece)
- **right_ascension** — Yükselen düğüm (derece)
- **eccentricity** — Yörünge eksantrikliği
- **arg_of_perigee** — Perigee argümanı (derece)
- **mean_anomaly** — Ortalama anomali (derece)
- **mean_motion** — Ortalama hareket (rev/day)
- **bstar** — Drag terimi

## Yapılandırma

`groups.js` dosyasında grupları düzenleyebilirsiniz.
`index.js` dosyasında `DELAY_BETWEEN_REQUESTS` değerini ayarlayabilirsiniz.

## Production (TLE yenileme)

Katalog **PostgreSQL** üzerindedir. Eski `sat.db` / `SAT_DB_PATH` (SQLite) yolu geçerli değildir.

1. Backend ile aynı `DATABASE_URL` (veya `POSTGRES_*`) kullanın.
2. Sunucuda cron ile `npm run generate` çalıştırın. Örnek: [`crontab.example`](crontab.example).
3. Celestrak 1 istek/sn kuralı korunur; tam koşu ~1+ dakika sürer.
4. Başarısız grup veya sıfır başarıda process `exitCode = 1` döner (cron uyarısı için).

Backend `GET /health` yanıtında `tle.maxEpoch`, `tle.groupsLastUpdated` ve `tle.ageHours` ile tazeliği kontrol edin.

## Kaynaklar

- [Celestrak](https://celestrak.org/)
- [TLE Format Documentation](https://celestrak.org/NORAD/documentation/tle-fmt.php)
