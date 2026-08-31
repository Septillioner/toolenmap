/**
 * HYG v4.4 star catalog (Hipparcos + Yale Bright Star + Gliese), CC BY-SA 4.0.
 *
 * Positions are stored as J2000 radians rather than the catalog's hour/degree
 * columns because every consumer wants radians, and proper motion is kept in
 * rad/year so the render snapshot can be written without further conversion.
 * pm_ra_rad_per_year is the great-circle rate (cos(dec) already folded in by
 * HYG), so it must not be divided by cos(dec) again when advancing the epoch.
 *
 * search_text is a precomputed lowercase blob of every designation a user might
 * type (proper name, Bayer/Flamsteed, HIP/HD/HR, Gliese, constellation). It
 * exists so search is one ILIKE against one column instead of a growing OR list.
 */
const STARS_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS stars (
  star_id INTEGER PRIMARY KEY,
  hip INTEGER,
  hd INTEGER,
  hr INTEGER,
  gliese TEXT,
  bayer_flamsteed TEXT,
  proper_name TEXT,
  bayer TEXT,
  flamsteed INTEGER,
  constellation TEXT,
  ra_j2000_rad DOUBLE PRECISION NOT NULL,
  dec_j2000_rad DOUBLE PRECISION NOT NULL,
  pm_ra_rad_per_year DOUBLE PRECISION NOT NULL DEFAULT 0,
  pm_dec_rad_per_year DOUBLE PRECISION NOT NULL DEFAULT 0,
  magnitude DOUBLE PRECISION NOT NULL,
  color_index DOUBLE PRECISION,
  spectral_type TEXT,
  distance_parsec DOUBLE PRECISION,
  search_text TEXT NOT NULL,
  synced_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_stars_magnitude ON stars (magnitude);
CREATE INDEX IF NOT EXISTS idx_stars_hip ON stars (hip) WHERE hip IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_stars_hd ON stars (hd) WHERE hd IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_stars_proper ON stars (proper_name) WHERE proper_name IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_stars_search_prefix ON stars (search_text text_pattern_ops);

CREATE TABLE IF NOT EXISTS star_catalog_meta (
  id INTEGER PRIMARY KEY,
  catalog_version TEXT NOT NULL,
  source_url TEXT NOT NULL,
  source_checksum TEXT NOT NULL,
  star_count INTEGER NOT NULL,
  data_license TEXT NOT NULL,
  completed_at TIMESTAMPTZ NOT NULL
);
`;

exports.up = async function up(knex) {
    await knex.raw(STARS_SCHEMA_SQL);
};

exports.down = async function down(knex) {
    await knex.schema.dropTableIfExists('star_catalog_meta');
    await knex.raw('DROP INDEX IF EXISTS idx_stars_search_prefix');
    await knex.raw('DROP INDEX IF EXISTS idx_stars_proper');
    await knex.raw('DROP INDEX IF EXISTS idx_stars_hd');
    await knex.raw('DROP INDEX IF EXISTS idx_stars_hip');
    await knex.raw('DROP INDEX IF EXISTS idx_stars_magnitude');
    await knex.schema.dropTableIfExists('stars');
};
