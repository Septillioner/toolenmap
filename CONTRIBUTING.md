# Contributing to ToolenMap

Bug reports, documentation improvements, and development contributions are welcome. ToolenMap uses [CC BY-NC-SA 4.0](LICENSE), which permits noncommercial development and sharing under its conditions. Read [NOTICE](NOTICE) for license scope and third-party exclusions.

## Report an issue

Search existing issues before opening a new one. For bugs, include the affected tool or view, reproduction steps, expected and actual results, browser / device, and a sanitized example URL when useful. Include whether the issue occurs on web, Android, or iOS. Remove credentials and precise personal location data from logs and screenshots.

Use the security process in [SECURITY.md](SECURITY.md) for vulnerabilities.

## Set up development

Follow [the local setup guide](docs/getting-started.md) and review [the architecture](docs/architecture.md). Install each package from its lockfile using `npm run install:all`.

Discuss larger behavior changes in an issue before implementing them. Use a branch such as `feature/short-description` or `fix/short-description` and keep the change focused.

## Submit a change

1. Update the code and the corresponding documentation.
2. Add meaningful tests when changing behavior that can be checked reliably. For rendering and device features, describe the manual checks and target hardware.
3. Run `npm test`, `npm run build`, and `git diff --check`. Run `npm --prefix frontend run lint` when changing frontend source and report any existing failures separately.
4. Open a pull request explaining the problem, resulting behavior, and validation performed.

Do not include `.env` files, downloaded catalogs, database dumps, signing assets, or generated application builds. Schema changes require a Knex migration and an updated reference SQL schema.

## Project conventions

- Keep shared catalog limits in `shared/constants.json`.
- Add frontend settings to the relevant `frontend/src/config/` domain.
- Preserve the boundary between the public map and the admin bundle.
- Keep high-frequency scene work outside React state updates.
- Maintain upstream data attribution and library notices.
- Write public documentation in English and use `ToolenMap` as the product name.

## Contribution rights

Submit only material you have the right to contribute. Unless separately agreed in writing, contributions are offered under the same CC BY-NC-SA 4.0 terms as the project. A contribution does not grant patent rights or give the maintainer additional commercial relicensing rights. Any separate commercial use of contributed material requires the necessary permission from its rights holders.
