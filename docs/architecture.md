# Architecture

## System overview

ToolenMap has three independently installed Node.js packages: the public map, the administration panel, and the catalog API. Both user interfaces are static builds. PostgreSQL stores catalogs and administrator credentials; satellite positions are computed on the client.

```mermaid
flowchart LR
    C[CelesTrak] --> I[Backend ingestion]
    N[SatNOGS DB] --> I
    H[HYG v4.4] --> I
    I --> D[(PostgreSQL)]
    D --> A[Express API]
    A --> M[React map]
    A --> P[React admin panel]
    P -->|Authenticated sync requests| I
    M --> W[SGP4 Web Worker]
    W --> R[Three.js renderer]
```

## Application boundaries

| Path | Responsibility |
| --- | --- |
| `frontend/src/components/Map/ThreeScene/` | Scene lifecycle, Earth layers, camera modes, satellite rendering, and HUD |
| `frontend/src/workers/satellite.worker.ts` | Satellite propagation outside the main thread |
| `frontend/src/utils/` | Orbit sampling, passes, look angles, celestial calculations, and share URLs |
| `frontend/src/config/` | Domain configuration, exported through `config/index.ts` and `config.ts` |
| `panel/src/views/` | Overview, sync hub, catalog, history, system health, and account views |
| `backend/src/routes/api.js` | API routing, authentication guards, and request limits |
| `backend/src/controllers/` | Request handling and database-backed catalog responses |
| `backend/src/ingestion/` | Source clients, parsing, synchronization, and provenance |
| `backend/src/cli/` | Operator commands for catalog synchronization |
| `backend/migrations/` | Versioned database changes; authoritative schema upgrade path |
| `database/schema.sql` | Reference schema, kept consistent with migrations |
| `shared/` | Shared limits, star snapshot format constants, and group taxonomy |

## Satellite data flow

1. The ingestion service downloads CelesTrak TLEs and updates groups, categories, satellites, and sync history.
2. The public API returns catalog rows, including TLE lines. Group listing defaults to `stations`.
3. The worker propagates loaded satellites with satellite.js. The main thread interpolates positions and renders instanced sprites.
4. Camera and tool state determine which loaded satellites occupy the bounded visible instance set. Selected targets are pinned by the LOD logic.
5. Orbit overlays, observer look angles, and pass predictions are calculated in the client.

The catalog can contain the same NORAD object in multiple groups. Reads deduplicate by `catalog_number` and select the row with the highest `id`; this is row-selection behavior, not a guarantee of the newest physical TLE epoch.

Shared limits currently allow 20,000 loaded satellites, 8,000 visible instances, 100 satellite search results, and 32 requested API groups. Limits are intentionally distinct.

## Rendering and observer tools

Three.js initializes WebGPU when supported and falls back to WebGL2. An animation loop advances scene time, updates satellite interpolation and Earth rotation, updates tool overlays, and renders. React owns interface state; frequent visual updates use scene objects and bounded buffers.

The [scene engineering guide](scene-engineering.md) documents coordinate frames, observer camera behavior, picking, and resource lifecycle constraints.

Camera modes support globe navigation, target orbiting, and observer POV. Observer calculations share look-angle helpers so radar, target locking, and HUD coordinates use a consistent frame. Radar uses local Euclidean range and can include satellites below the observer horizon; its list is not a visibility forecast.

Earth layers and border assets load on demand. All-visible orbit lines are batched and capped. See [performance](performance.md) for budgets and profiling.

## Stars and celestial objects

HYG ingestion verifies the configured archive checksum, stores star rows, and records catalog provenance. `/api/stars/catalog` serves a versioned binary snapshot; the frontend decoder shares its constants with the backend. The snapshot is fetched when the POV star layer needs it. Magnitude sorting permits a bounded draw range without rebuilding the geometry.

Astronomy Engine provides Sun and Moon ephemerides. Star proper motion updates are separated from per-frame scene rotation. See [data sources](data-sources.md) for attribution.

## Authentication and HTTP behavior

Public catalog routes are unauthenticated. The admin panel uses PostgreSQL users with scrypt password hashes and an HMAC-signed `tm_admin` cookie. Cookies are `HttpOnly`, `SameSite=Lax`, and `Secure` in production. Password changes invalidate existing cookies through the password-hash fingerprint.

The initial seed reads `ADMIN_USER` and `ADMIN_PASSWORD`; subsequent seeds preserve the existing account. Login reads the database rather than the seed password. `SESSION_SECRET` signs sessions.

Catalog responses use ETags and conditional requests. Large satellite list and group responses use a bounded in-process serialized response cache. The star snapshot uses a separate binary cache. Private admin, GeoIP, and single-satellite responses use `no-store` policies where configured.

## Share URLs and native applications

Share URLs encode selected satellite, groups, active tool, camera mode, and camera pose. Observer location is not serialized into normal share links. Measurement query parameters are gated by the developer-tools build setting.

Capacitor packages the map only, under application ID `io.github.septillioner.toolenmap` and display name `ToolenMap`. Native sharing uses the configured public site origin. Geolocation and sharing use native bridges where available; orientation and camera use browser APIs. See [mobile applications](mobile.md).
