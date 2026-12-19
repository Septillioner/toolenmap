# ToolenMap — Administration panel

A separate React / TypeScript application for catalog ingestion, history, system health, and admin account security.

See [local setup](../docs/getting-started.md) and [deployment](../docs/deployment.md).

## Commands

```sh
npm ci
npm run dev
npm run build
```

The Vite base path is `/panel/`; development uses port 5174 and proxies `/api` to port 5001. Production uses an authenticated same-origin API. Configure and seed the admin through the backend environment.

See the root [LICENSE](../LICENSE) and [NOTICE](../NOTICE) for licensing.
