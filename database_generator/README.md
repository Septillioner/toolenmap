# Celestrak Database Generator

Celestrak sitesindeki tüm TLE (Two-Line Element) verilerini çekip SQLite veritabanına organize bir şekilde kaydeden Node.js uygulaması.

## 🎯 Özellikler

- ✅ Celestrak'taki **tüm grupları** otomatik olarak çeker
- ✅ TLE verilerini **parametrelere ayırır** (inclination, eccentricity, vb.)
- ✅ **Orijinal TLE formatını** da saklar
- ✅ Grupları **kategorilere göre organize** eder
- ✅ **Many-to-many** ilişki (bir uydu birden fazla grupta olabilir)
- ✅ **Sync geçmişi** tutar
- ✅ **Rate limiting** ile Celestrak sunucusunu yormaz

## 📊 Veritabanı Şeması

### Tablolar:

1. **categories** - Kategori bilgileri (Weather, Communications, Navigation, vb.)
2. **groups** - Grup bilgileri (starlink, weather, gps-ops, vb.)
3. **satellites** - Uydu bilgileri ve TLE parametreleri
4. **tle_data** - Orijinal TLE satırları (line1, line2)
5. **satellite_groups** - Uydu-Grup ilişkileri (many-to-many)
6. **sync_history** - Senkronizasyon geçmişi

## 🚀 Kurulum

```bash
# Bağımlılıkları yükle
npm install

# Veritabanını oluştur ve verileri çek
npm start
```

## 📝 Kullanım

```bash
# Tüm grupları çek ve veritabanını oluştur
npm run generate
```

Program çalıştığında:
1. `celestrak.db` adında bir SQLite veritabanı oluşturur
2. Tüm grupları sırayla çeker (yaklaşık 60+ grup)
3. Her grup için TLE verilerini parse eder
4. Veritabanına organize bir şekilde kaydeder
5. Özet rapor gösterir

## 📦 Çıktı

- **celestrak.db** - SQLite veritabanı dosyası
- Konsol çıktısında detaylı ilerleme raporu
- Başarılı/başarısız grup sayıları
- Toplam uydu sayısı

## 🔍 Örnek Sorgular

```sql
-- Tüm kategorileri listele
SELECT * FROM categories;

-- Bir kategorideki grupları listele
SELECT g.* FROM groups g
JOIN categories c ON g.category_id = c.id
WHERE c.name = 'Communications Satellites';

-- Starlink uydularını listele
SELECT s.* FROM satellites s
JOIN satellite_groups sg ON s.id = sg.satellite_id
JOIN groups g ON sg.group_id = g.id
WHERE g.name = 'starlink';

-- En son güncellenen gruplar
SELECT name, last_updated, satellite_count 
FROM groups 
ORDER BY last_updated DESC 
LIMIT 10;

-- Sync geçmişi
SELECT * FROM sync_history 
ORDER BY synced_at DESC 
LIMIT 20;
```

## 📋 TLE Parametreleri

Her uydu için şu parametreler saklanır:

- **catalog_number** - NORAD katalog numarası
- **name** - Uydu adı
- **classification** - Sınıflandırma (U=Unclassified, C=Classified, S=Secret)
- **intl_designator** - Uluslararası tanımlayıcı
- **epoch_date** - TLE epoch tarihi
- **inclination** - Yörünge eğimi (derece)
- **right_ascension** - Yükselen düğüm (derece)
- **eccentricity** - Yörünge eksantrikliği
- **arg_of_perigee** - Perigee argümanı (derece)
- **mean_anomaly** - Ortalama anomali (derece)
- **mean_motion** - Ortalama hareket (rev/day)
- **bstar** - Drag terimi
- Ve daha fazlası...

## ⚙️ Yapılandırma

`groups.js` dosyasında grupları düzenleyebilirsiniz.
`index.js` dosyasında `DELAY_BETWEEN_REQUESTS` değerini ayarlayabilirsiniz.

## 📚 Kaynaklar

- [Celestrak](https://celestrak.org/)
- [TLE Format Documentation](https://celestrak.org/NORAD/documentation/tle-fmt.php)
