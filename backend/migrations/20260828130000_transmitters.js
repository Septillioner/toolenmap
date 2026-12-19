/**
 * SatNOGS transmitter catalog. Keep in sync with database/schema.sql.
 *
 * Joined to satellites by catalog_number (NORAD), not by satellites.id:
 * a satellites row is one (catalog_number, group_name) TLE record, so the
 * same NORAD has several rows and there is no unique column to reference.
 *
 * Frequencies are Hz in BIGINT - the ISS Ku downlink (15003400000) overflows INTEGER.
 * uuid is the SatNOGS-stable transmitter id and is the FK target for a future
 * transmitter_spectrum table.
 */
const TRANSMITTERS_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS transmitters (
  uuid TEXT PRIMARY KEY,
  catalog_number INTEGER,
  norad_follow_id INTEGER,
  satnogs_sat_id TEXT NOT NULL,
  description TEXT,
  type TEXT,
  status TEXT,
  alive BOOLEAN,
  uplink_low BIGINT,
  uplink_high BIGINT,
  uplink_drift BIGINT,
  uplink_drifted BIGINT,
  downlink_low BIGINT,
  downlink_high BIGINT,
  downlink_drift BIGINT,
  downlink_drifted BIGINT,
  mode TEXT,
  mode_id INTEGER,
  uplink_mode TEXT,
  invert BOOLEAN,
  baud DOUBLE PRECISION,
  service TEXT,
  citation TEXT,
  iaru_coordination TEXT,
  iaru_coordination_url TEXT,
  itu_notification JSONB,
  frequency_violation BOOLEAN,
  unconfirmed BOOLEAN,
  params JSONB,
  source_updated_at TIMESTAMPTZ,
  synced_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_transmitters_catalog ON transmitters (catalog_number);
CREATE INDEX IF NOT EXISTS idx_transmitters_catalog_status ON transmitters (catalog_number, status);
CREATE INDEX IF NOT EXISTS idx_transmitters_follow ON transmitters (norad_follow_id) WHERE norad_follow_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_transmitters_downlink ON transmitters (downlink_low) WHERE downlink_low IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_transmitters_uplink ON transmitters (uplink_low) WHERE uplink_low IS NOT NULL;
`;

exports.up = async function up(knex) {
    await knex.raw(TRANSMITTERS_SCHEMA_SQL);
};

exports.down = async function down(knex) {
    await knex.raw('DROP INDEX IF EXISTS idx_transmitters_uplink');
    await knex.raw('DROP INDEX IF EXISTS idx_transmitters_downlink');
    await knex.raw('DROP INDEX IF EXISTS idx_transmitters_follow');
    await knex.raw('DROP INDEX IF EXISTS idx_transmitters_catalog_status');
    await knex.raw('DROP INDEX IF EXISTS idx_transmitters_catalog');
    await knex.schema.dropTableIfExists('transmitters');
};
