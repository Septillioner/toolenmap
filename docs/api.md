# API reference

The API listens on `127.0.0.1:5001` by default. Public catalog paths start with `/api`; health is at `/health`. The tables below describe the current implementation, not a versioned external API compatibility guarantee.

## Public routes

| Method | Path | Query / response |
| --- | --- | --- |
| GET | `/health` | Database check, distinct satellite count, and TLE freshness metadata; 200 or 503 |
| GET | `/api/satellite/groups` | `{ groups: [{ name, satellite_count }] }` |
| GET | `/api/satellite/list` | `group` and optional `q`; `{ satellites }`, with `total` for search |
| GET | `/api/satellite/get` | `sat_id` (NORAD or international designator) or exact `sat_name`; `{ satellite }`, or 404 |
| GET | `/api/satellite/transmitters` | Positive numeric `sat_id`; `{ transmitters }` |
| GET | `/api/stars/catalog` | Binary star snapshot; 503 before the first star ingestion |
| GET | `/api/stars/search` | `q`; `{ stars }` |
| GET | `/api/geoip` | Client-IP estimate: `{ state, latitude, longitude }` when available |

### Satellite listing and search

```sh
curl "http://127.0.0.1:5001/api/satellite/list?group=stations"
curl "http://127.0.0.1:5001/api/satellite/list?group=gps-ops,galileo"
curl "http://127.0.0.1:5001/api/satellite/list?group=all"
curl "http://127.0.0.1:5001/api/satellite/list?q=ISS"
curl "http://127.0.0.1:5001/api/satellite/get?sat_id=25544"
```

`group` accepts comma-separated values and repeated query parameters, capped at 32 unique groups. An omitted group defaults to `stations` for listing. Search without a group searches across the catalog. `group=all` disables group filtering.

Search matches satellite names and catalog-number text. A nonempty query shorter than two characters returns an empty search result. Search returns at most 100 rows, while `total` reports the number of distinct matching catalog numbers. Listings return at most 20,000 rows; the map independently caps visible instances at 8,000.

Satellite rows include aliases such as `OBJECT_NAME`, `NORAD_CAT_ID`, `EPOCH`, `GROUP_NAME`, and `line1` / `line2`. See `SATELLITE_SELECT` in `backend/src/controllers/satelliteController.js` for the complete field mapping.

### Star catalog

The snapshot is a little-endian binary payload with a 32-byte header, metadata JSON, and fixed-size 24-byte star records. The magic is `TMST`, with schema version 1. Header and record constants live in `shared/constants.json`; the encoder and decoder are `backend/src/starCatalogSnapshot.js` and `frontend/src/utils/starCatalogSnapshot.ts`.

Star search requires two characters and returns at most 60 results. It matches names and supported catalog designations. Snapshot responses include provenance headers when metadata is present: `X-Data-License` and `X-Data-Source`.

### GeoIP

The endpoint uses the request IP, not a caller-supplied `ip` query. Loopback and unresolved addresses can return `{ state: false }`. This is an approximate fallback, not precise observer geolocation.

## Admin routes

Requests with a body use JSON. All routes except login and logout require a valid admin cookie. Admin responses are private and not stored in caches.

| Method | Path | Body / behavior |
| --- | --- | --- |
| POST | `/api/admin/login` | `{ "username": "...", "password": "..." }`; sets session cookie |
| POST | `/api/admin/logout` | Clears session cookie |
| GET | `/api/admin/me` | Current username |
| POST | `/api/admin/password` | `{ "currentPassword": "...", "newPassword": "..." }`; invalidates prior sessions |
| GET | `/api/admin/status` | Health, catalog, ingestion, and session status |
| POST | `/api/admin/sync` | Optional `group` or `groups`; background execution defaults to true |
| POST | `/api/admin/sync/transmitters` | Starts transmitter synchronization in the background |
| POST | `/api/admin/sync/stars` | Starts star synchronization in the background |
| GET | `/api/admin/sync/status` | Ingestion progress and available groups |

Satellite sync accepts `{ "group": "stations" }` or `{ "groups": ["stations", "gps-ops"] }`. An empty body selects all groups. `background: false` runs satellite ingestion within the request; background mode is preferred for longer jobs. Busy ingestion requests can return 409. Background starts return 202.

New passwords must be 12–256 characters and differ from the current password. A password change ends the current session; sign in again.

## Caching and limits

| Response | Policy |
| --- | --- |
| Satellite lists without `q`, group index, star snapshot | ETag; `public, max-age=7200, stale-while-revalidate=300` |
| Satellite / star search, transmitter lookup | ETag; short catalog cache (`max-age=60`) |
| Admin, single-satellite, GeoIP | Private / no-store |

Conditional requests may return 304. Browser caches can retain a catalog listing for two hours across an ingestion; the server's changed catalog generation invalidates its internal body cache when a new request reaches it.

Outside `NODE_ENV=development`, the shared API budget is 120 requests per IP per minute. Additional per-route budgets are 60 for satellites, 60 for stars, 20 for GeoIP, 10 for login, and 5 for password changes. Health checks are outside these limits. Exceeded budgets return 429 with `{ "error": "Too many requests" }`.

Internal failures return a generic error rather than a client-visible stack trace. Configure trusted proxy handling deliberately so IP-based limits use the intended client address.
