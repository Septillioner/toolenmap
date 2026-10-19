# Security policy

## Reporting a vulnerability

Use the repository's **Security → Report a vulnerability** feature when private reporting is enabled. If it is unavailable, ask the maintainer for a private reporting channel through their profile; keep the initial request free of exploit details. Do not publish credentials or a working exploit in a public issue.

Include the affected revision, component, reproduction steps, impact, and a minimal sanitized proof of concept. The project does not currently promise a response SLA or support window for older revisions.

## Deployment responsibilities

Operators should follow [the deployment guide](docs/deployment.md), use HTTPS, set independent database and session secrets, and keep the database off public interfaces. `VITE_*` variables are part of public client bundles and must not contain secrets.

The admin seed reads environment credentials and preserves an existing account. Rotate a password through the panel; changing `ADMIN_PASSWORD` alone does not update a stored account. If an earlier deployment used the former hard-coded seed credentials, rotate that account before exposing the panel.

Review dependency updates and preserve database backups before migration. Report upstream data integrity problems separately from application vulnerabilities where appropriate.
