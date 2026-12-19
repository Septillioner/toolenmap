# ToolenMap — Map application

React, TypeScript, and Three.js application with a satellite propagation worker and Capacitor native projects.

See the [project README](../README.md), [local setup guide](../docs/getting-started.md), [architecture](../docs/architecture.md), and [mobile guide](../docs/mobile.md).

## Commands

Run from this directory after `npm ci`:

```sh
npm run dev
npm run build
npm run lint
npm run preview
```

`build` type-checks and produces `dist/`. Development and preview proxy `/api` to port 5001. Keep `VITE_API_BASE_URL=/api` for web builds; configure absolute HTTPS URLs for native mode.

The code license and exclusions are documented in the root [LICENSE](../LICENSE) and [NOTICE](../NOTICE).
