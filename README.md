<div align="center">

<img src="frontend/public/icons/icon-512.png" alt="ToolenMap logo" width="112" height="112" />

# ToolenMap

### Satellites above you. A sky to explore.

An interactive 3D satellite map with live orbits, observer tools, and a ground-level view of the night sky.

[![License: MIT](https://img.shields.io/badge/license-MIT-4db2ff?style=flat-square)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)](#architecture)
[![Node.js 22](https://img.shields.io/badge/Node.js-22-5fa04e?style=flat-square&logo=nodedotjs&logoColor=white)](#local-development)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white)](#quick-start)

**[Features](#features-showcase)** · **[Quick start](#quick-start)** · **[Local development](#local-development)** · **[Configuration](#configuration)** · **[Architecture](#architecture)** · **[Contributing](#contributing)**

![ToolenMap 3D globe with live satellites](docs/images/feature-3d-globe.png)

</div>

---

## What is ToolenMap?

ToolenMap is a self-hostable satellite observatory that runs in the browser. Spin a textured Earth, follow live orbits, set a ground station, and look up from that station as satellites, stars, the Sun, and the Moon cross the sky.

It is built for amateur radio operators, satellite watchers, students, and anyone who wants a spatial picture of what is overhead right now. Positions come from CelesTrak orbital elements and are propagated in the browser. Transmitter records come from SatNOGS DB. Stars come from the HYG catalog.

The public map, the administration panel, and the catalog API are separate packages in this repository. You can run the stack with Docker Compose or on a local Node.js 22 host.

## Table of contents

- [What is ToolenMap?](#what-is-toolenmap)
- [Features showcase](#features-showcase)
  - [3D globe](#3d-globe)
  - [Earth layers](#earth-layers)
  - [Satellite layers and groups](#satellite-layers-and-groups)
  - [Search](#search)
  - [Satellite details](#satellite-details)
  - [Camera modes](#camera-modes)
  - [Observer tools](#observer-tools)
  - [Night sky and observer POV](#night-sky-and-observer-pov)
  - [Time and playback](#time-and-playback)
  - [Shortcuts and developer tools](#shortcuts-and-developer-tools)
  - [Administration panel](#administration-panel)
- [Quick start](#quick-start)
- [Local development](#local-development)
- [Configuration](#configuration)
- [Architecture](#architecture)
- [Repository layout](#repository-layout)
- [Contributing](#contributing)
- [Credits](#credits)
- [License](#license)

## Features showcase

Every subsection below matches a real control, panel, or view in the current application. Screenshots were captured from a running local instance with live catalog data.

### 3D globe

#### Interactive 3D satellite globe

The map opens on a textured Earth with live satellite points, country borders, and a day/night terminator. Drag to orbit, scroll to zoom, and click a satellite to select it. Click the Earth to place the observer station.

How to use it: open the map, wait for the catalog to load, then drag the globe and click any satellite point.

![Interactive 3D satellite globe](docs/images/feature-3d-globe.png)

### Earth layers

#### Layers dock: Earth surface

The Layers dock on the right edge holds Earth, satellite, and sky controls. The Earth section switches surface textures, border overlays, and the latitude/longitude grid.

How to use it: open **Layers**, expand **Earth**, and pick a surface, border mode, or grid.

![Layers dock Earth surface controls](docs/images/feature-layers-earth.png)

#### 8K realistic Earth

**8K** loads the high-resolution photoreal Earth textures, including oceans, clouds, and city lights on the night side.

How to use it: Layers → Earth → Surface → **8K**.

![8K realistic Earth texture](docs/images/feature-earth-8k.png)

#### 4K performance Earth

**4K** uses the same realistic look with smaller textures, which is lighter on memory and GPU time.

How to use it: Layers → Earth → Surface → **4K**.

![4K performance Earth texture](docs/images/feature-earth-4k.png)

#### Black ocean shell

**Black** replaces the photo texture with a dark ocean shell so borders, grids, and satellite points stand out.

How to use it: Layers → Earth → Surface → **Black**.

![Black minimalist Earth shell](docs/images/feature-earth-black.png)

#### Neon coast and border Earth

**Neon** draws a near-black globe with glowing coastlines and political borders.

How to use it: Layers → Earth → Surface → **Neon**.

![Neon glowing coastline Earth](docs/images/feature-earth-neon.png)

#### Country line borders

**Country Lines** overlays political borders on the current Earth surface.

How to use it: Layers → Earth → Borders → **Country Lines**.

![Country line border overlay](docs/images/feature-borders-country-lines.png)

#### Coast outline borders

**Outline** draws a coast outline without interior political borders.

How to use it: Layers → Earth → Borders → **Outline**. Choose **None** to hide both overlays.

![Coast outline border overlay](docs/images/feature-borders-outline.png)

#### Latitude and longitude grid

**Lat/Long** draws a coordinate grid on the globe.

How to use it: Layers → Earth → Grid → **Lat/Long**.

![Latitude and longitude grid](docs/images/feature-lat-long-grid.png)

### Satellite layers and groups

#### Layers dock: satellite controls

The Satellites section sets color mode, visibility filters, orbit drawing, and which CelesTrak groups are loaded. You can hide the satellite layer without losing the current selection or group set.

How to use it: open **Layers** and expand **Satellites**.

![Layers dock satellite controls](docs/images/feature-layers-satellites.png)

#### All visible orbits

**Show orbits** draws orbit paths for the satellites currently on the map. The renderer batches those lines and caps how many are drawn at once.

How to use it: Layers → Satellites → Orbits → **Show orbits**.

![All visible satellite orbits](docs/images/feature-all-orbits.png)

#### Default satellite color

**Default** paints satellites in the original point color.

How to use it: Layers → Satellites → Color → **Default**.

![Default satellite color mode](docs/images/feature-color-default.png)

#### Altitude color mode

**Altitude** colors points by orbital regime, from LEO through MEO and GEO to HEO, with a legend in the Layers panel.

How to use it: Layers → Satellites → Color → **Altitude**.

![Altitude color mode](docs/images/feature-color-altitude.png)

#### Inclination color mode

**Inclination** maps orbital inclination from 0° to 180° onto a red-to-blue scale.

How to use it: Layers → Satellites → Color → **Inclination**.

![Inclination color mode](docs/images/feature-color-inclination.png)

#### Group color mode

**Group** colors each satellite by the CelesTrak group that loaded it, so mixed catalogs stay distinguishable.

How to use it: Layers → Satellites → Color → **Group**.

![Group color mode](docs/images/feature-color-group.png)

#### Satellite group picker

The group picker lists the catalog taxonomy: mega-constellations, stations, navigation, weather, and the other registered CelesTrak groups. Selected groups appear as chips, with a live satellite count.

How to use it: Layers → Satellites → Groups. Check a group to load it, or use **Clear** and **Default**.

![Satellite group picker](docs/images/feature-satellite-groups.png)

#### Only selected filter

**Only selected** hides every satellite except the current selection, which is useful when a dense constellation would otherwise cover the globe.

How to use it: select a satellite, then Layers → Satellites → Filter → **Only selected**.

![Only selected satellite visibility filter](docs/images/feature-only-selected.png)

### Search

#### Unified search panel

Search covers satellites and sky objects from one panel. Scopes are **All**, **Satellites**, and **Sky**. The empty state explains that you can type a satellite name, NORAD number, star name, HIP, or HD identifier.

How to use it: click **Search** in the toolbar, or open the search panel and start typing.

![Unified search panel](docs/images/feature-search-empty.png)

#### Satellite search

Satellite results show the name, NORAD number, group, and orbit class. Selecting a result focuses that object and opens its detail card.

How to use it: Search → **Satellites**, then type a name or NORAD ID such as `ISS`.

![Satellite search results](docs/images/feature-search-satellites.png)

#### Sky search

Sky search finds stars, the Sun, and the Moon. Star rows include magnitude. Look-angle details need a Home location.

How to use it: Search → **Sky**, then type a name such as `Sirius`.

![Sky and star search results](docs/images/feature-search-sky.png)

### Satellite details

#### Overview card

Selecting a satellite opens a docked card with live latitude, longitude, altitude, and speed, plus a radio spectrum strip. Actions include **Focus**, **Set radar target**, **Find passes**, and **Copy view**.

How to use it: click a satellite or pick one from search. Stay on the **Overview** tab.

![Selected satellite overview card](docs/images/feature-satellite-overview.png)

#### Selected overlays

The Overview card toggles five overlays for the selection: **Orbit**, **Ground track**, **Nadir**, **Footprint**, and **Trail**.

How to use it: select a satellite and turn the overlay chips on or off.

![Selected satellite orbit overlays](docs/images/feature-selected-overlays.png)

#### Orbit parameters

The **Orbit** tab lists period, inclination, eccentricity, RAAN, argument of perigee, mean anomaly, mean motion, and epoch age.

How to use it: select a satellite and open **Orbit**.

![Satellite orbital parameters](docs/images/feature-satellite-orbit.png)

#### Two-line elements

The **TLE** tab shows the international designator, classification, epoch, and the raw two-line element set used for propagation.

How to use it: select a satellite and open **TLE**.

![Satellite TLE details](docs/images/feature-satellite-tle.png)

#### Radio transmitters

The **Radio** tab lists SatNOGS transmitters with downlink frequency, mode, type, status, and service. Filter **Active** or **All**.

How to use it: select a satellite and open **Radio**. Click the spectrum strip on Overview to jump here.

![Satellite radio transmitters](docs/images/feature-satellite-radio.png)

#### Passes for the selected satellite

The card **Passes** tab predicts upcoming passes over the Home station, with rise, peak, set, duration, and a sortable list.

How to use it: set Home, select a satellite, then open **Passes** or click **Find passes**.

![Selected satellite pass predictions](docs/images/feature-satellite-passes.png)

#### Shareable view

**Copy view** copies a link that restores the selected satellite, loaded groups, camera pose, and active tool.

How to use it: select a satellite and click **Copy view** on the Overview card.

### Camera modes

#### Globe-oriented camera

**Globe** orbits around Earth. Dragging rotates the planet under a camera that stays aimed at the globe.

How to use it: click the globe icon in the toolbar.

![Globe-oriented camera mode](docs/images/feature-camera-globe.png)

#### Target-oriented camera

**Target** orbits around the current selection, so you can inspect a satellite from different angles.

How to use it: select a satellite, then click the crosshair icon.

![Target-oriented camera mode](docs/images/feature-camera-target.png)

#### Follow satellite

**Follow** keeps the camera chasing the selected satellite as it moves.

How to use it: select a satellite and click the follow icon. Click again to stop.

![Follow satellite camera mode](docs/images/feature-follow-satellite.png)

#### Focus Earth

**Focus Earth** resets the camera to a full-globe framing.

How to use it: click the scan icon in the toolbar.

![Focus Earth camera reset](docs/images/feature-focus-earth.png)

### Observer tools

#### Home observer station

**Home** requests the browser location, places a station marker, and stores that point as the observer. The clock strip then shows the station coordinates. You can also click the Earth to set the observer.

How to use it: click **Home** and allow location access, or click a point on the globe.

![Observer Home station on the globe](docs/images/feature-observer-home.png)

#### Tools menu

**Tools** opens the observer instruments: **Radar** and **Passes**.

How to use it: click **Tools** in the toolbar and pick an instrument.

![Observer tools menu](docs/images/feature-tools-menu.png)

#### Satellite radar

Radar lists nearby satellites from the Home station or a radar target, with azimuth, elevation, and range. Range rings are drawn on the globe. Radar uses local range and can include objects below the horizon; it is a proximity list, not a visibility forecast.

How to use it: set Home, open **Tools → Radar**, and optionally click **Set radar target** on a satellite card.

![Satellite radar HUD](docs/images/feature-radar.png)

#### Pass prediction panel

The Passes tool shows the next pass as a hero card, with rise, peak, and set times, plus a filter sentence for minimum elevation and time span. The table sorts by time, height, or length. **Change target** picks another satellite.

How to use it: set Home, open **Tools → Passes**, and adjust the elevation and time filters.

![Observer pass prediction panel](docs/images/feature-passes.png)

### Night sky and observer POV

#### Ground-level night sky

**POV** drops the camera to the Home station and looks into the sky. Stars, labeled satellites, the Sun, the Moon, and an azimuth/elevation grid appear from the observer's point of view.

How to use it: set Home, then click the eye icon (**POV**). Drag to look around.

![Ground-level night sky observer view](docs/images/feature-night-sky.png)

#### Observer POV HUD

The POV HUD shows an azimuth tape, elevation scale, look crosshair, and live coordinates. On supported devices, **Gyro** follows device orientation and **Camera** overlays the rear camera.

How to use it: enter POV and use the top strip and the scales around the view.

![Observer POV HUD controls](docs/images/feature-pov-controls.png)

#### Sky layers

In POV, the Sky section of Layers toggles stars, sets limiting magnitude, and shows or hides the Az/El grid. The Sun and Moon stay visible.

How to use it: enter POV, open **Layers**, expand **Sky**.

![Sky layers limiting magnitude and Az/El grid](docs/images/feature-layers-sky.png)

#### POV look lock

**Lock** keeps the POV camera aimed at the selected satellite or sky target as it moves. **Unlock** returns free look.

How to use it: enter POV, select a target, then click **Lock**.

![POV look-lock tracking a satellite](docs/images/feature-pov-lock.png)

### Time and playback

#### Simulation clock

The UTC clock can pause or run the scene at 1x, 10x, 60x, 600x, or 3600x. Live mode follows wall-clock time.

How to use it: click the speed pill on the clock and pick a rate.

![Simulation speed menu](docs/images/feature-time-controls.png)

#### Fast-forward and go live

When the scene is paused or running off the wall clock, the clock shows **SIMULATION** and a **Go live** button that snaps back to now at 1x.

How to use it: choose a speed above 1x, then click **Go live** to return to real time.

![Fast-forward simulation at 60x](docs/images/feature-simulation-speed.png)

### Shortcuts and developer tools

#### Keyboard and mouse shortcuts

The shortcuts dialog lists the core gestures: click a satellite to select, click Earth to set the observer, and press `?` to toggle the list.

How to use it: click the help icon, or press `?`.

![Keyboard and mouse shortcuts](docs/images/feature-shortcuts.png)

#### Developer tools

In development builds, **Developer Tools** shows rendering stage timings, satellite counts, and related telemetry.

How to use it: run the map in development and click the code icon in the toolbar.

![Developer tools rendering HUD](docs/images/feature-developer-tools.png)

### Administration panel

The panel is a separate app served at `/panel/`. It manages catalog ingestion, group health, and the operator account.

#### Panel login

Operators sign in with the seeded admin account. Local HTTP development needs `NODE_ENV=development`.

How to use it: open `/panel/` and sign in.

![Administration panel login](docs/images/feature-panel-login.png)

#### Overview

Overview summarizes database status, TLE freshness, ingestion activity, catalog coverage, recent sync runs, and the largest groups.

How to use it: sign in and open **Overview**.

![Administration panel overview](docs/images/feature-panel-overview.png)

#### Sync Hub

Sync Hub triggers SatNOGS transmitter sync, HYG star catalog sync, a full group pass, or a single CelesTrak group.

How to use it: open **Sync Hub** and start the sync you need.

![Administration panel Sync Hub](docs/images/feature-panel-sync-hub.png)

#### Groups catalog

Groups Catalog lists registered groups, categories, tracked satellite counts, and per-group sync actions.

How to use it: open **Groups Catalog**, filter or search, and retry a group if needed.

![Administration panel groups catalog](docs/images/feature-panel-catalog.png)

#### Sync history

Sync History records each ingestion run with status, satellite counts, and timestamps.

How to use it: open **Sync History** and filter by success, error, or empty runs.

![Administration panel sync history](docs/images/feature-panel-history.png)

#### System health

System Health reports PostgreSQL connectivity, catalog size, TLE freshness, ingestion state, and operator session details.

How to use it: open **System Health** and run diagnostics if you need a fresh check.

![Administration panel system health](docs/images/feature-panel-health.png)

#### Account security

Account Security rotates the operator password. The new password must be 12 to 256 characters and different from the current one. Changing it signs out existing sessions.

How to use it: open **Account Security**, enter the current and new passwords, and save.

![Administration panel account security](docs/images/feature-panel-account.png)

## Quick start

### Requirements

- Node.js 22, npm 10 or newer, and Git
- Docker with Compose for the API and PostgreSQL
- A browser with WebGL2; WebGPU is used when available
- Internet access to install packages and populate catalogs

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

Set `NODE_ENV=development` for local HTTP use. Replace the example database password before any shared or production deployment. To enable the administration panel, also set `ADMIN_USER`, an `ADMIN_PASSWORD` of 12–256 characters, and a random `SESSION_SECRET`. Generate a session secret with:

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

Optional catalog imports:

```sh
docker compose exec backend npm run sync
docker compose exec backend npm run sync:transmitters
docker compose exec backend npm run sync:stars
```

The [setup guide](docs/getting-started.md) covers a host-based API, environment overrides, and troubleshooting.

## Local development

Each application has its own package and lockfile. The root package provides convenience commands:

```sh
npm run install:all    # npm ci in backend, frontend, and panel
npm run dev:frontend   # Map development server
npm run dev:panel      # Admin development server
npm run dev:backend    # API on the host, with a configured database
npm test               # Backend tests
npm run build          # Type-check and build both web applications
```

To run the API on the host instead of in Compose:

```sh
docker compose up -d postgres
cp backend/.env.example backend/.env
npm --prefix backend run migrate
npm --prefix backend run seed
npm --prefix backend run sync -- stations
npm --prefix backend run dev
```

Do not also run the Compose backend on port 5001. For frontend source changes, lint with `npm --prefix frontend run lint`.

Review [architecture](docs/architecture.md) before changing scene behavior, shared limits, ingestion, or API contracts. The [performance guide](docs/performance.md) describes renderer budgets and profiling tools.

### Self-hosting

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

These commands build native mode, synchronize the platform project, and open its IDE. Configure the HTTPS API URL and native CORS origins using the [mobile guide](docs/mobile.md).

## Configuration

Root Compose and host settings live in `.env`. The host API also reads `backend/.env`. Frontend and panel public build variables use `VITE_*` and must never contain secrets.

| Variable | Where | Purpose |
| --- | --- | --- |
| `POSTGRES_USER` | `.env` | PostgreSQL user |
| `POSTGRES_PASSWORD` | `.env` | PostgreSQL password |
| `POSTGRES_DB` | `.env` | PostgreSQL database name |
| `POSTGRES_HOST` | `.env` | Database host for host-side tools |
| `POSTGRES_PORT` | `.env` | Published PostgreSQL port, default `5432` |
| `POSTGRES_DATA` | `.env` | Host path for Postgres data |
| `DATABASE_URL` | `.env`, `backend/.env` | Full database URL; required unless all `POSTGRES_*` values are set |
| `NODE_ENV` | `.env`, `backend/.env` | Use `development` for local HTTP panel login |
| `PORT` | `.env`, `backend/.env` | API port, default `5001` |
| `HOST` | `backend/.env` | Host API bind address; Compose sets `0.0.0.0` inside the container |
| `API_BIND` | `.env` | Host interface for the published API port, default `127.0.0.1` |
| `TRUST_PROXY` | `.env`, `backend/.env` | Set to `1` only behind a trusted reverse proxy |
| `CORS_ORIGINS` | `.env`, `backend/.env` | Comma-separated browser origins; empty means same-origin only |
| `ADMIN_USER` | `.env`, `backend/.env` | Seeds the first operator account |
| `ADMIN_PASSWORD` | `.env`, `backend/.env` | Seed password, 12–256 characters; later changes happen in the panel |
| `SESSION_SECRET` | `.env`, `backend/.env` | Signs the panel login cookie |
| `VITE_API_BASE_URL` | frontend / panel env | API base URL; web development uses `/api` |
| `VITE_PUBLIC_SITE_URL` | frontend env | Canonical HTTPS origin for share links in native builds |
| `VITE_ENABLE_DEVTOOLS` | frontend env | Optional measurement-build flag for developer tools |

See [`.env.example`](.env.example), [`backend/.env.example`](backend/.env.example), and [`frontend/.env.example`](frontend/.env.example) for the checked-in templates.

## Architecture

| Layer | Stack |
| --- | --- |
| Map | React 19, TypeScript, Three.js (WebGPU with WebGL2 fallback), satellite.js, Astronomy Engine |
| Admin panel | React and TypeScript, served at `/panel/` |
| API | Node.js 22, Express 5, Knex |
| Database | PostgreSQL 16 |
| Native shells | Capacitor for Android and iOS |

The public map and admin panel are static builds. PostgreSQL stores catalogs and administrator credentials. Satellite positions are computed in the browser: a Web Worker propagates TLEs with SGP4, and the main thread interpolates and renders instanced points. Observer look angles, pass predictions, and celestial positions are also computed on the client.

Catalog ingestion pulls CelesTrak GP/TLE groups, SatNOGS DB transmitters, and the HYG v4.4 star catalog. The panel and CLI share that ingestion path.

See [architecture](docs/architecture.md) for data flow and scene boundaries, and [API](docs/api.md) for catalog endpoints.

## Repository layout

- `frontend/` — Map interface, 3D scene, satellite worker, and native projects
- `backend/` — Catalog API, database migrations, and ingestion services
- `panel/` — Administration interface
- `shared/` — Catalog limits, binary format constants, and satellite group definitions
- `database/` — Reference SQL schema
- `deploy/` — Reverse proxy configuration example
- `docs/` — Setup, architecture, API, operations, and development guides
- `docs/images/` — Feature screenshots used in this README
- `.github/` — CI and issue / pull request templates

## Contributing

Bug reports, documentation improvements, and development contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md) before submitting changes or reporting a vulnerability.

The [roadmap](docs/roadmap.md) tracks known issues and planned work. Keep credentials, database files, personal locations, and signing keys out of reports and commits.

## Credits

Orbital elements come from **CelesTrak**, transmitter records from **SatNOGS DB / Libre Space Foundation**, and stars from **HYG v4.4 / David Nash, Astronexus**. SatNOGS and HYG data retain their recorded **CC BY-SA 4.0** terms.

The map builds on **satellite.js**, **Astronomy Engine**, **Three.js**, and **React**. See [data sources and attribution](docs/data-sources.md) and [NOTICE](NOTICE) for third-party terms.

Predictions depend on catalog freshness and observer settings. The application currently requires a network connection.

## License

Original ToolenMap source and documentation use the [MIT License](LICENSE). Third-party libraries, catalogs, and bundled assets retain their own terms. See [NOTICE](NOTICE) for scope and exclusions.

---

<div align="center">

**ToolenMap** · Authored by [septillioner](https://github.com/Septillioner)

Licensed under the [MIT License](LICENSE). Third-party components retain their own terms.

</div>
