# 🛰️ Celestrak Database Generation Report

**Generated:** 2025-12-31 16:52:00 UTC+3

## ✅ Summary

- **Total Groups Processed:** 52/52 (100% success)
- **Total Satellites:** 30,734 entries
- **Unique Satellites:** 17,211 (NORAD catalog numbers)
- **Database Size:** 11 MB
- **Database File:** `celestrak.db`

## 📊 Categories Breakdown

| Category | Groups |
|----------|--------|
| Communications Satellites | 17 |
| Weather & Earth Resources Satellites | 10 |
| Special-Interest Satellites | 9 |
| Navigation Satellites | 8 |
| Scientific Satellites | 4 |
| Miscellaneous Satellites | 4 |

## 🏆 Top 10 Groups by Satellite Count

| Rank | Group Name | Satellites |
|------|------------|------------|
| 1 | active | 14,026 |
| 2 | starlink | 9,297 |
| 3 | fengyun-1c-debris | 1,851 |
| 4 | satnogs | 707 |
| 5 | oneweb | 651 |
| 6 | cosmos-2251-debris | 590 |
| 7 | geo | 571 |
| 8 | last-30-days | 418 |
| 9 | analyst | 226 |
| 10 | kuiper | 180 |

## 🔍 Sample Data (Starlink)

| Name | NORAD ID | Inclination | Mean Motion |
|------|----------|-------------|-------------|
| STARLINK-1008 | 44714 | 53.0551° | 15.064 rev/day |
| STARLINK-1012 | 44718 | 53.0588° | 15.064 rev/day |
| STARLINK-1017 | 44723 | 53.0493° | 15.190 rev/day |
| STARLINK-1019 | 44724 | 53.0485° | 15.605 rev/day |
| STARLINK-1020 | 44725 | 53.0557° | 15.064 rev/day |

## 📋 Database Schema

Flattened schema from `database.js`. There are no `tle_data` or `satellite_groups` tables. Group membership and raw TLE lines live on `satellites`.

### Tables:
1. **categories** - Satellite categories (`id`, `name`, `created_at`)
2. **groups** - Celestrak groups (`id`, `name`, `category_id`, `last_updated`, `satellite_count`, `created_at`)
3. **satellites** - One row per satellite per group. Includes parsed TLE fields plus `group_id`, `group_name`, `line1`, `line2`
4. **sync_history** - Per-group sync runs (`group_name`, `satellites_count`, `status`, `error_message`, `synced_at`)

### Key Features:
- **Duplicate Prevention:** Unique index on `(catalog_number, group_name)`, not on `catalog_number` alone. The same NORAD ID can appear in more than one group as separate rows.
- **UPSERT Logic:** `ON CONFLICT(catalog_number, group_name)` updates the existing row for that group with the latest TLE.
- **Flattened groups:** Membership is `satellites.group_name` (and `group_id`). No join table.
- **Raw TLE Storage:** `line1` and `line2` are columns on `satellites`.
- **Parsed Parameters:** Orbital fields are extracted and stored on the same row.

## 🔧 Useful Queries

### Get all satellites in a group:
```sql
SELECT *
FROM satellites
WHERE group_name = 'starlink';
```

### Get groups for a specific satellite:
```sql
SELECT s.group_name, c.name as category
FROM satellites s
LEFT JOIN groups g ON s.group_id = g.id
LEFT JOIN categories c ON g.category_id = c.id
WHERE s.catalog_number = 25544; -- ISS
```

### Get latest TLE for a satellite:
```sql
SELECT name, line1, line2
FROM satellites
WHERE catalog_number = 25544
ORDER BY updated_at DESC
LIMIT 1;
```

### Statistics by category:
```sql
SELECT c.name,
       COUNT(DISTINCT s.catalog_number) as satellites,
       COUNT(DISTINCT g.id) as groups
FROM categories c
LEFT JOIN groups g ON c.id = g.category_id
LEFT JOIN satellites s ON s.group_name = g.name
GROUP BY c.name;
```

## Next Steps

1. **Backend Integration:** Point the backend at this file (`celestrak.db`) or copy it to `backend/data/sat.db`. Override with `SAT_DB_PATH` if needed.
2. **API Endpoints:** Query `satellites.group_name` for group filters; do not assume a many-to-many join table.
3. **Auto-Update:** Schedule periodic generator runs to refresh TLE data.
4. **Filtering:** Add filters by orbit type, altitude, etc.
5. **Visualization:** Display satellites on the 3D map.

## 📚 References

- [Celestrak](https://celestrak.org/)
- [TLE Format](https://celestrak.org/NORAD/documentation/tle-fmt.php)
- [GP Data Formats](https://celestrak.org/NORAD/documentation/gp-data-formats.php)
