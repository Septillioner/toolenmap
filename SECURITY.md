# Security policy

## Reporting a vulnerability

Use the repository's **Security → Report a vulnerability** feature when private reporting is enabled. If it is unavailable, ask the maintainer for a private reporting channel through their GitHub profile; keep the initial request free of exploit details. Do not publish credentials or a working exploit in a public issue.

Include the affected revision, component, reproduction steps, impact, and a minimal sanitized proof of concept. The project does not currently promise a response SLA or support window for older revisions.

## Deployment responsibilities

Operators should follow [the deployment guide](docs/deployment.md), use HTTPS, set independent database and session secrets, and keep the database off public interfaces. `VITE_*` variables are part of public client bundles and must not contain secrets.

The admin seed reads environment credentials and preserves an existing account. Rotate a password through the panel; changing `ADMIN_PASSWORD` alone does not update a stored account. If an earlier deployment used a former hard-coded seed credential, rotate that account before exposing the panel.

Review dependency updates and preserve database backups before migration. Report upstream data integrity problems separately from application vulnerabilities where appropriate.

## Repository checks

CI scans repository history with Gitleaks and rejects tracked operator deployment files such as root `pablo.yaml` / `pablo.yml`. Scanner downloads are version-pinned and SHA-256 verified. Findings are redacted in logs.

With Gitleaks installed locally, inspect history and staged changes before publishing:

```sh
gitleaks git --redact=100 --ignore-gitleaks-allow --log-opts="--all" .
gitleaks git --redact=100 --ignore-gitleaks-allow --staged .
```

Keep scan reports outside the repository. Automated detection is a review aid; also inspect environment files, connection strings, deployment configuration, and archive contents. If a real credential was published, revoke or rotate it even after removing it from Git history.
