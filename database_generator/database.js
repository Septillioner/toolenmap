import Database from 'better-sqlite3';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

/**
 * SQLite veritabanı oluşturur ve şemayı hazırlar
 * Flattened Structure (Düzleştirilmiş Yapı)
 */
export function createDatabase(dbPath = join(__dirname, 'celestrak.db')) {
    const db = new Database(dbPath);

    // Kategoriler tablosu
    db.exec(`
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

    // Gruplar tablosu
    db.exec(`
    CREATE TABLE IF NOT EXISTS groups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      category_id INTEGER,
      last_updated DATETIME,
      satellite_count INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (category_id) REFERENCES categories(id)
    )
  `);

    // Uydu verileri tablosu (Flattened / Düzleştirilmiş Yapı)
    // Her kayıt, bir uydunun belirli bir gruptaki durumunu temsil eder.
    db.exec(`
    CREATE TABLE IF NOT EXISTS satellites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      group_id INTEGER,
      group_name TEXT,
      catalog_number INTEGER NOT NULL,
      name TEXT NOT NULL,
      classification TEXT,
      intl_designator TEXT,
      epoch_year INTEGER,
      epoch_day REAL,
      epoch_date TEXT,
      mean_motion_dot REAL,
      mean_motion_ddot REAL,
      bstar REAL,
      ephemeris_type INTEGER,
      element_number INTEGER,
      inclination REAL,
      right_ascension REAL,
      eccentricity REAL,
      arg_of_perigee REAL,
      mean_anomaly REAL,
      mean_motion REAL,
      rev_number INTEGER,
      line1 TEXT,
      line2 TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (group_id) REFERENCES groups(id)
    )
  `);

    // Sync geçmişi tablosu
    db.exec(`
    CREATE TABLE IF NOT EXISTS sync_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      group_name TEXT NOT NULL,
      satellites_count INTEGER,
      status TEXT,
      error_message TEXT,
      synced_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

    // Aynı grupta aynı uydu tekrar etmesin (Composite Unique Key)
    // Bu sayede aynı grupta aynı uydu varsa güncellenir, tekrar eklenmez.
    db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_satellites_catalog_group 
    ON satellites(catalog_number, group_name)
  `);

    // İndeksler
    db.exec(`
    CREATE INDEX IF NOT EXISTS idx_satellites_catalog ON satellites(catalog_number);
    CREATE INDEX IF NOT EXISTS idx_satellites_group_name ON satellites(group_name);
  `);

    console.log('✅ Database schema created successfully (Flattened)');
    return db;
}

/**
 * Kategori ekler veya mevcut kategoriyi döndürür
 */
export function insertCategory(db, categoryName) {
    const stmt = db.prepare('INSERT OR IGNORE INTO categories (name) VALUES (?)');
    stmt.run(categoryName);

    const category = db.prepare('SELECT id FROM categories WHERE name = ?').get(categoryName);
    return category.id;
}

/**
 * Grup ekler veya günceller
 */
export function insertOrUpdateGroup(db, groupName, categoryId) {
    const stmt = db.prepare(`
    INSERT INTO groups (name, category_id, last_updated)
    VALUES (?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(name) DO UPDATE SET
      last_updated = CURRENT_TIMESTAMP,
      category_id = excluded.category_id
  `);
    stmt.run(groupName, categoryId);

    const group = db.prepare('SELECT id FROM groups WHERE name = ?').get(groupName);
    return group.id;
}

/**
 * Uydu ekler (Grup bilgisiyle birlikte)
 */
export function insertSatellite(db, satelliteData, groupId, groupName) {
    // Line1 ve Line2 verilerini satelliteData içinden alıyoruz
    const line1 = satelliteData.line1;
    const line2 = satelliteData.line2;

    const stmt = db.prepare(`
    INSERT INTO satellites (
      group_id, group_name, catalog_number, name, classification, intl_designator,
      epoch_year, epoch_day, epoch_date, mean_motion_dot, mean_motion_ddot,
      bstar, ephemeris_type, element_number, inclination, right_ascension,
      eccentricity, arg_of_perigee, mean_anomaly, mean_motion, rev_number,
      line1, line2, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(catalog_number, group_name) DO UPDATE SET
      name = excluded.name,
      classification = excluded.classification,
      intl_designator = excluded.intl_designator,
      epoch_year = excluded.epoch_year,
      epoch_day = excluded.epoch_day,
      epoch_date = excluded.epoch_date,
      mean_motion_dot = excluded.mean_motion_dot,
      mean_motion_ddot = excluded.mean_motion_ddot,
      bstar = excluded.bstar,
      ephemeris_type = excluded.ephemeris_type,
      element_number = excluded.element_number,
      inclination = excluded.inclination,
      right_ascension = excluded.right_ascension,
      eccentricity = excluded.eccentricity,
      arg_of_perigee = excluded.arg_of_perigee,
      mean_anomaly = excluded.mean_anomaly,
      mean_motion = excluded.mean_motion,
      rev_number = excluded.rev_number,
      line1 = excluded.line1,
      line2 = excluded.line2,
      updated_at = CURRENT_TIMESTAMP
  `);

    stmt.run(
        groupId,
        groupName,
        satelliteData.catalogNumber,
        satelliteData.name,
        satelliteData.classification,
        satelliteData.intlDesignator,
        satelliteData.epochYear,
        satelliteData.epochDay,
        satelliteData.epochDate,
        satelliteData.meanMotionDot,
        satelliteData.meanMotionDdot,
        satelliteData.bstar,
        satelliteData.ephemerisType,
        satelliteData.elementNumber,
        satelliteData.inclination,
        satelliteData.rightAscension,
        satelliteData.eccentricity,
        satelliteData.argOfPerigee,
        satelliteData.meanAnomaly,
        satelliteData.meanMotion,
        satelliteData.revNumber,
        line1,
        line2
    );
}

/**
 * Sync geçmişi ekler
 */
export function insertSyncHistory(db, groupName, count, status, errorMessage = null) {
    const stmt = db.prepare(`
    INSERT INTO sync_history (group_name, satellites_count, status, error_message)
    VALUES (?, ?, ?, ?)
  `);
    stmt.run(groupName, count, status, errorMessage);
}

/**
 * Grup uydu sayısını günceller
 */
export function updateGroupSatelliteCount(db, groupId, groupName) {
    const stmt = db.prepare(`
    UPDATE groups 
    SET satellite_count = (
      SELECT COUNT(*) FROM satellites WHERE group_name = ?
    )
    WHERE id = ?
  `);
    stmt.run(groupName, groupId);
}
