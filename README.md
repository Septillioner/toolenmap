<div align="center">

<img src="frontend/public/icons/icon-512.png" alt="ToolenMap logo" width="112" height="112" />

# ToolenMap

### Satellites above you. A sky to explore.

An interactive 3D satellite map with orbital tracking, observer tools, and a ground-level view of the night sky.

[![License: MIT](https://img.shields.io/badge/license-MIT-4db2ff?style=flat-square)](LICENSE)
[![Node.js 22](https://img.shields.io/badge/Node.js-22-5fa04e?style=flat-square)](#development)
[![Rendering: WebGPU and WebGL2](https://img.shields.io/badge/rendering-WebGPU_%C2%B7_WebGL2-52525b?style=flat-square)](docs/architecture.md)
[![Targets: Web, Android, iOS](https://img.shields.io/badge/targets-Web_%C2%B7_Android_%C2%B7_iOS-52525b?style=flat-square)](docs/mobile.md)

**[Features](#features)** · **[Quick start](#quick-start)** · **[Development](#development)** · **[Documentation](docs/README.md)** · **[Credits](#credits)**

![ToolenMap 3D globe with satellite orbits](docs/images/toolenmap-globe.png)

![ToolenMap observer night-sky view](docs/images/toolenmap-night-sky.png)

</div>

---

## What is ToolenMap?

ToolenMap is a self-hostable satellite observatory in the browser. Spin a textured Earth, follow live orbits, set your location, and look up from the ground as satellites, stars, the Sun, and the Moon cross the sky.

It is built for amateur radio operators, satellite watchers, students, and anyone who wants a spatial picture of what is overhead right now.

## Features

- **Interactive 3D globe.** Switch Earth layers, browse satellite groups, and find objects by name or NORAD catalog number.
- **Orbital tracking.** Inspect orbital parameters and TLEs, display orbits, and explore ground tracks and footprints.
- **Observer tools.** Set a location, use the satellite radar, inspect look angles, and predict upcoming passes.
- **Ground-level night sky.** Enter observer POV to explore satellites, stars, the Sun, and the Moon. Supported devices can add orientation controls and a camera overlay.
- **Radio details.** View satellite transmitter frequencies and modes from SatNOGS DB.
- **Shareable views.** Preserve the selected satellite, groups, camera pose, and active tool in a link.
- **Catalog operations.** Use a separate administration panel to synchronize data, inspect ingestion history, and check system health.

Built with **React**, **TypeScript**, **Three.js**, and a **Node.js / PostgreSQL** backend. Satellite propagation runs in a Web Worker using **satellite.js**; celestial calculations use **Astronomy Engine**.

> **Platforms:** The map runs in a browser. Capacitor projects for Android and iOS package the same map; native setup and device checks are documented separately.

## Architecture

| Layer | Stack |
| --- | --- |
| Map | React, TypeScript, Three.js (WebGPU with WebGL2 fallback), satellite.js, Astronomy Engine |
| Admin panel | React and TypeScript, served at `/panel/` |
| API | Node.js 22, Express, Knex |
| Database | PostgreSQL 16 |
| Native shells | Capacitor for Android and iOS |

The public map and admin panel are static builds. PostgreSQL stores catalogs and administrator credentials. Satellite positions are computed in the browser. See [architecture](docs/architecture.md) for data flow and scene boundaries.

## Explore

[Run locally](#quick-start) · [Observer and rendering architecture](docs/architecture.md) · [API](docs/api.md) · [Deploy](docs/deployment.md) · [Mobile](docs/mobile.md) · [Contribute](CONTRIBUTING.md)

---

## Quick start

### Requirements

- **Node.js 22**, npm 10 or newer, and Git.
- **Docker with Compose** for the API and PostgreSQL.
- A browser with **WebGL2** support; WebGPU is used when available.
- Internet access to install packages and populate catalogs.

### Docker Compose

Clone the repository and install the application packages:

```sh
git clone https://github.com/Septillioner/toolenmap.git
cd toolenmap
npm run install:all
```

Copy `.env.example` to `.env`:

```powershell
# Windows PowerShell
Copy-Item .env.example .env
```

```sh
# macOS / Linux
cp .env.example .env
```

Set `NODE_ENV=development` for local HTTP use. Replace the example database password before any shared or production deployment. To enable the administration panel, also set `ADMIN_USER`, an `ADMIN_PASSWORD` of 12–256 characters, and a random `SESSION_SECRET`. You can generate a session secret with:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Start the API and database, populate the default satellite group, and launch the map:

```sh
docker compose up -d --build
docker compose exec backend npm run sync -- stations
npm run dev:frontend
```

Open the URL printed by Vite, normally **http://localhost:5173**. The development server proxies API requests to port 5001.

To use the admin panel, open a second terminal:

```sh
npm run dev:panel
```

The panel is normally available at **http://localhost:5174/panel/**. Sign in with the account created from your environment settings.

The [setup guide](docs/getting-started.md) covers a host-based API, optional star and transmitter imports, environment overrides, and troubleshooting.

## Development

Each application has its own package and lockfile. The root package provides convenience commands:

```sh
npm run dev:frontend   # Map development server
npm run dev:panel      # Admin development server
npm run dev:backend    # API on the host, with a configured database
npm test               # Backend admin seed tests
npm run build          # Type-check and build both web applications
```

Use either the host API or the Compose API on port 5001. For frontend source changes, the ESLint command is `npm --prefix frontend run lint`.

Review the [architecture](docs/architecture.md) before changing scene behavior, shared limits, ingestion, or API contracts. The [performance guide](docs/performance.md) describes renderer budgets and profiling tools.

## Self-hosting

```sh
npm run build
```

The web outputs are `frontend/dist/` and `panel/dist/`. Serve them behind HTTPS, with `/api/` and `/health` forwarded to the backend. Production uses `NODE_ENV=production` and independent database and session secrets.

See [deployment](docs/deployment.md) for reverse proxy configuration, migrations, catalog refreshes, and backups.

For native projects:

```sh
npm --prefix frontend run cap:android
npm --prefix frontend run cap:ios
```

These commands build native mode, synchronize the platform project, and open its IDE. Android requires Android Studio; iOS requires macOS and Xcode. Configure the HTTPS API URL and native CORS origins using the [mobile guide](docs/mobile.md). Rebuild web mode before deploying `frontend/dist/` as the website.

## Repository layout

- `frontend/` — Map interface, 3D scene, satellite worker, and native projects.
- `backend/` — Catalog API, database migrations, and ingestion services.
- `panel/` — Administration interface.
- `shared/` — Catalog limits, binary format constants, and satellite group definitions.
- `database/` — Reference SQL schema.
- `deploy/` — Reverse proxy configuration example.
- `docs/` — Setup, architecture, API, operations, and development guides.
- `.github/` — CI and issue / pull request templates.

## Contributing and security

Bug reports, documentation improvements, and development contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md) before submitting changes or reporting a vulnerability.

The [roadmap](docs/roadmap.md) tracks known issues and planned work. Keep credentials, database files, personal locations, and signing keys out of reports and commits.

## Credits

Orbital elements come from **CelesTrak**, transmitter records from **SatNOGS DB / Libre Space Foundation**, and stars from **HYG v4.4 / David Nash, Astronexus**. SatNOGS and HYG data retain their recorded **CC BY-SA 4.0** terms.

The map builds on **satellite.js**, **Astronomy Engine**, **Three.js**, and **React**. See [data sources and attribution](docs/data-sources.md) and [NOTICE](NOTICE) for third-party terms and unresolved asset provenance.

Predictions depend on catalog freshness and observer settings. The application currently requires a network connection; offline catalogs and pass notifications are planned work.

## License

Original ToolenMap source and documentation use the [MIT License](LICENSE). Third-party libraries, catalogs, and bundled assets retain their own terms. See [NOTICE](NOTICE) for scope and exclusions.

---

<div align="center">

**ToolenMap** · Authored by [septillioner](https://github.com/Septillioner)

Licensed under the [MIT License](LICENSE). Third-party components retain their own terms.

</div>
