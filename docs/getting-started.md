# Getting started

## Requirements

- Node.js 22 and npm 10 or newer.
- Docker with Compose for the supported local PostgreSQL setup, or an existing PostgreSQL 16 instance.
- A browser with WebGL2 support. WebGPU is used when available.
- Internet access for npm packages and upstream catalog ingestion.

Commands below run from the repository root unless a different directory is shown. Each application has its own lockfile; this repository does not use npm workspaces.

## Install dependencies

```sh
npm run install:all
```

This runs `npm ci` in `backend`, `frontend`, and `panel`. The root package contains convenience scripts and has no runtime dependencies.

## Option A: API and database in Docker

Copy `.env.example` to `.env`. On PowerShell:

```powershell
Copy-Item .env.example .env
```

On macOS or Linux:

```sh
cp .env.example .env
```

For local HTTP development, set `NODE_ENV=development`. Replace the example `POSTGRES_PASSWORD` and `DATABASE_URL` before any shared deployment. Configure `ADMIN_USER`, `ADMIN_PASSWORD` (12–256 characters), and `SESSION_SECRET` to enable panel login. Generate a session secret with:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Start the services and ingest the small default satellite group:

```sh
docker compose up -d --build
docker compose exec backend npm run sync -- stations
```

The backend entrypoint applies migrations and runs the admin seed before starting the API. The seed creates the configured user only when it does not already exist. Empty admin credentials skip account creation. `SESSION_SECRET` is required for login.

Start the map and, optionally, the panel in separate terminals:

```sh
npm run dev:frontend
```

```sh
npm run dev:panel
```

| Service | Default address |
| --- | --- |
| Map | `http://localhost:5173` |
| Panel | `http://localhost:5174/panel/` |
| API health | `http://127.0.0.1:5001/health` |
| PostgreSQL | `127.0.0.1:5432` |

Vite proxies `/api` to the backend. The map server can choose another port when 5173 is occupied; use its printed URL.

## Option B: API on the host

Start only PostgreSQL using the root `.env`:

```sh
docker compose up -d postgres
```

Copy `backend/.env.example` to `backend/.env`, set the database connection and optional admin credentials, and add `NODE_ENV=development` for HTTP development. The API and CLI load `backend/.env` before the root `.env`; pre-existing process variables take precedence.

```sh
npm --prefix backend run migrate
npm --prefix backend run seed
npm --prefix backend run sync -- stations
npm --prefix backend run dev
```

Do not also run the Compose backend on port 5001. The backend binds to loopback unless `HOST` is set. Database access uses `DATABASE_URL` or all five `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_HOST`, `POSTGRES_PORT`, and `POSTGRES_DB` values.

## Populate optional catalogs

For Docker:

```sh
docker compose exec backend npm run sync
docker compose exec backend npm run sync:transmitters
docker compose exec backend npm run sync:stars
```

For a host API, use the same commands through `npm --prefix backend run ...`. A full satellite sync requests every configured group; use a single group during initial setup. Stars and transmitters are independent imports and can be started from the panel.

## Configuration

| File | Purpose |
| --- | --- |
| `.env` | Compose service settings; fallback configuration for host API / CLI |
| `backend/.env` | Host API and CLI settings; not automatically injected into Compose |
| `frontend/.env.example` | Documented web build variables |
| `frontend/.env.development` | Checked-in web development defaults |
| `frontend/.env.production` | Checked-in web production defaults |
| `frontend/.env.native` | Native mode API and public site URLs |
| `panel/.env.example` | Panel API base URL example |

Local Vite overrides belong in ignored `.env.local` or `.env.[mode].local` files in the corresponding application directory. `VITE_*` values are public build-time values: never place secrets in them. Keep web `VITE_API_BASE_URL=/api`; native builds need an absolute HTTPS API URL.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Map has no satellites | Run `sync -- stations`; inspect backend logs and `/health` |
| API reports database errors | Check the connection string, PostgreSQL health, and migrations |
| Panel cannot sign in on localhost | Set `NODE_ENV=development` for local HTTP; configure and seed the admin; set a session secret |
| Updating `ADMIN_PASSWORD` has no effect | Seeding preserves existing users. Change the password in the panel |
| Star catalog returns 503 | Run `sync:stars`; inspect upstream download and checksum errors |
| Location is unavailable | Use localhost or HTTPS, grant permission, or enter an observer manually |
| Device orientation or camera is unavailable | Use HTTPS and a compatible device; inspect permission prompts |
| Native API requests fail | Verify the absolute native API URL and backend CORS allowlist |

Stop local containers with `docker compose down`. Database files remain in `POSTGRES_DATA` (default `./postgres_data`).
