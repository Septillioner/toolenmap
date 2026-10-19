# ToolenMap — Backend

Express 5 catalog API with PostgreSQL / Knex and ingestion commands for satellites, transmitters, and stars.

See [local setup](../docs/getting-started.md), [API reference](../docs/api.md), and [deployment](../docs/deployment.md).

## Commands

```sh
npm ci
npm run migrate
npm run seed
npm run sync -- stations
npm run dev
npm test
```

Configure the database before migrations or ingestion. An optional admin account is created from `ADMIN_USER` and `ADMIN_PASSWORD`; existing accounts are preserved.

See the root [LICENSE](../LICENSE) and [NOTICE](../NOTICE) for licensing.
