# ToolenMap

**Explore satellites, orbital paths, and the night sky in an interactive 3D map.**

ToolenMap combines a browser-based globe with satellite tracking, observer tools, and a ground-level sky view. Orbital propagation runs in a Web Worker; a separate API maintains the satellite, transmitter, and star catalogs.

[Documentation](docs/README.md) · [Local setup](docs/getting-started.md) · [Deployment](docs/deployment.md) · [Usage license](LICENSE)

## Features

- **Interactive globe:** multiple Earth layers, satellite groups, search by name or NORAD ID, and selectable orbital overlays.
- **Satellite details:** TLEs, orbital parameters, ground tracks, footprints, and transmitter information.
- **Observer tools:** location selection, nearby-satellite radar, look angles, and pass predictions.
- **Sky view:** observer POV, Sun and Moon ephemerides, HYG stars, optional device orientation, and a camera overlay on supported devices.
- **Shareable views:** links preserve the satellite selection, groups, camera pose, and active tool.
- **Operations panel:** authenticated catalog synchronization, ingestion history, health information, and password management.
- **Mobile shells:** Capacitor projects for Android and iOS, built from the web application.

## Technology

| Component | Stack |
| --- | --- |
| Map | React 19, TypeScript, Vite 7, Three.js with WebGPU / WebGL2 fallback |
| Orbit and sky calculations | satellite.js, Astronomy Engine, Web Workers |
| API | Node.js 22, Express 5, Knex |
| Database | PostgreSQL 16 |
| Admin panel | React, TypeScript, Vite |
| Native applications | Capacitor 8 |

## Run locally

Install Node.js 22 and Docker with Compose, then run from the repository root:

```sh
npm run install:all
```

Copy `.env.example` to `.env`. Set `ADMIN_USER`, a unique `ADMIN_PASSWORD` of at least 12 characters, and a random `SESSION_SECRET` if you want to use the admin panel. The database credentials in the example are for local development only.

```sh
docker compose up -d --build
docker compose exec backend npm run sync -- stations
npm run dev:frontend
```

Open the URL printed by Vite, normally `http://localhost:5173`. In a second terminal, start the panel:

```sh
npm run dev:panel
```

The panel is normally available at `http://localhost:5174/panel/`. For this local HTTP setup, set `NODE_ENV=development` in `.env` before starting Compose so the admin cookie works over HTTP. Production requires HTTPS and `NODE_ENV=production`.

See [the setup guide](docs/getting-started.md) for native Node.js operation, optional catalogs, configuration, and troubleshooting.

## Repository layout

```text
ToolenMap/
├── backend/       Express API, database migrations, and catalog ingestion
├── frontend/      3D map and Capacitor native projects
├── panel/         Administration application
├── shared/        Shared catalog limits and group definitions
├── database/      Reference SQL schema
├── deploy/        Reverse proxy configuration
├── docs/          Setup, architecture, API, and operations guides
└── .github/       CI and issue / pull request templates
```

## Development checks

```sh
npm test
npm run build
```

The backend tests cover admin account seeding. The build command type-checks and builds both web applications. A frontend ESLint command is also available: `npm --prefix frontend run lint`.

## Data and accuracy

Orbital elements come from CelesTrak, transmitter records from SatNOGS DB, and stars from HYG v4.4. Catalog ingestion requires internet access. Predictions depend on element freshness and observer settings; they are intended for exploration and observation planning.

[Data attribution](docs/data-sources.md) documents the separate data terms and outstanding texture provenance. The repository includes install metadata but no service worker or offline catalog support.

## Usage and contributions

ToolenMap's original source and documentation use the standard [CC BY-NC-SA 4.0 license](LICENSE). Noncommercial use, development, and redistribution are allowed with attribution and the applicable share-alike conditions. Commercial use requires separate permission. The license grants no patent or trademark rights and is not an OSI open-source license. See [NOTICE](NOTICE) for scope and third-party exclusions.

Creative Commons [does not recommend its licenses for software](https://creativecommons.org/faq/#can-i-apply-a-creative-commons-license-to-software). This project uses this standard license to express its noncommercial, attribution, and share-alike policy without a patent grant. The license text governs permitted uses.

Read [CONTRIBUTING.md](CONTRIBUTING.md) before proposing changes and [SECURITY.md](SECURITY.md) before reporting a vulnerability.

Powered by **LYSEP**. Authored by **septillioner**.
