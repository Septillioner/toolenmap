# Production deployment

ToolenMap deploys as two static applications plus an Express API and PostgreSQL. Serve the map and panel behind an HTTPS reverse proxy; forward `/api/` and `/health` to the backend.

## Build the applications

```sh
npm run install:all
npm test
npm run build
```

Build outputs are `frontend/dist/` and `panel/dist/`. Keep `VITE_API_BASE_URL=/api` for same-origin web deployment. These values are compiled into the bundles; changing server environment variables later does not rebuild the UI.

Copy the map and panel outputs into the directories configured in [the Nginx example](../deploy/nginx.example.conf). The example uses `/var/www/toolenmap` and the sibling `/var/www/toolenmap-panel` so replacing the map directory does not remove panel files. Configure the real hostname and TLS certificate paths, then validate Nginx configuration before reload.

`pablo.yaml` is the existing LYSEP deployment configuration. Its absolute remote paths refer to existing server directories and are independent of the Git repository name. In particular, its panel target differs from the sibling layout in the Nginx example. Align the selected deployment layout before running it; do not mix the two directory conventions.

## Configure the services

Copy `.env.example` to `.env` on the server and set:

| Variable | Production setting |
| --- | --- |
| `NODE_ENV` | `production` |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Dedicated database credentials; replace development defaults |
| `POSTGRES_DATA` | Persistent, backed-up data directory |
| `POSTGRES_PORT` | Host port for local administration, if published |
| `PORT` | API port; default 5001 |
| `API_BIND` | `127.0.0.1` when the proxy runs on the host |
| `TRUST_PROXY` | `1` only when requests arrive through one trusted proxy |
| `CORS_ORIGINS` | Empty for same-origin web; explicit origins for cross-origin / native clients |
| `ADMIN_USER`, `ADMIN_PASSWORD` | Initial admin seed; password length 12–256 characters |
| `SESSION_SECRET` | Random secret, generated independently of the password |

The Compose backend constructs its database URL from the PostgreSQL variables and connects to the internal hostname `postgres`. The root `DATABASE_URL` is used by host-side tools; it is not the container connection override. Percent-encode special characters when constructing a PostgreSQL URL, including credentials interpolated by Compose.

The supplied Compose file publishes PostgreSQL's port on all host interfaces. For production, bind it to loopback or remove the `postgres.ports` mapping when only containers need access. For example, replace its port mapping with:

```yaml
ports:
  - "127.0.0.1:${POSTGRES_PORT:-5432}:5432"
```

Start and inspect the services:

```sh
docker compose up -d --build
docker compose ps
docker compose logs --tail=100 backend
curl --fail http://127.0.0.1:5001/health
```

Container startup runs migrations, then the admin seed, then the API. Existing users are preserved. Changing the seed environment password does not rotate an existing account; use the panel's Account Security view. Changing `SESSION_SECRET` invalidates existing cookies.

## Refresh catalogs

```sh
docker compose exec -T backend npm run sync -- stations
docker compose exec -T backend npm run sync
docker compose exec -T backend npm run sync:transmitters
docker compose exec -T backend npm run sync:stars
```

There is no built-in recurring scheduler. Configure cron, a systemd timer, or another job runner for satellite refreshes and retain job output. Respect upstream request policies and avoid overlapping scheduled and panel-triggered jobs. Ingestion coordination inside the API process does not coordinate separate CLI processes.

A host cron example, with paths adapted to your server:

```cron
0 */6 * * * cd /srv/ToolenMap && docker compose exec -T backend npm run sync >> /var/log/toolenmap-sync.log 2>&1
```

This is an example cadence, not an upstream freshness guarantee. Choose refresh frequency for the groups and usage you operate. Transmitters and stars use independent imports; the HYG archive version and checksum are pinned in the client code.

## Proxy and cache behavior

- Redirect HTTP to HTTPS and configure certificates for the chosen host.
- Forward client IP headers only through a trusted proxy. The current `TRUST_PROXY=1` configuration trusts one hop.
- Serve `index.html` with revalidation and hashed Vite assets with long immutable caching.
- Enable compression for JSON, JavaScript, CSS, and text at the proxy.
- Keep `/api` uncached at the proxy; the API sends its own catalog cache headers.
- Test `/panel/`, login, password changes, and logout over HTTPS.

Frontend builds inject a CSP. Additional HTTP-only protections such as `frame-ancestors` must be configured as response headers at the proxy; a meta CSP does not enforce every directive. HSTS is also a proxy responsibility.

## Monitoring and backup

`/health` returns 503 on database failure. A 200 response does not assert that the catalog is populated or sufficiently fresh: also inspect `satelliteCount`, `tle.groupsLastUpdated`, and recent ingestion results. `tle.ageHours` combines the latest epoch and sync timestamps; a future TLE epoch can produce a negative value.

Back up PostgreSQL with your standard `pg_dump` / restore workflow and test restoration into a separate database. Protect the service environment file and native signing credentials. Take a database backup before applying new migrations. The backend does not currently provide structured request logging or graceful shutdown handling.

## Release checks

- [ ] Builds and backend tests pass.
- [ ] Production environment values and database port exposure are reviewed.
- [ ] HTTPS serves the map and panel and proxies the API.
- [ ] Health, satellite listing, and optional imported catalogs respond correctly.
- [ ] Scheduled sync output and failures are monitored.
- [ ] Database backup and restore procedure is verified.
- [ ] Data attribution and texture redistribution permissions are resolved for the intended release.
- [ ] Native packages, if released, pass physical-device checks in [the mobile guide](mobile.md).
