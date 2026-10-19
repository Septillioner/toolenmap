# Roadmap

This document tracks known follow-ups. Items are not release commitments and should be verified against the current build before implementation.

## Known behavior to validate

- [ ] Investigate observer POV zoom behavior on desktop and touch devices.
- [ ] Reproduce reported crosshair and satellite-locking issues in POV; capture expected and actual behavior before changing camera math.

Reproduce these reports on the affected platform before choosing a fix.

## Release preparation

- [ ] Record licenses and provenance for Earth textures and country-outline data.
- [ ] Review dependency security advisories and validate applicable upgrades before a production release.
- [ ] Complete target-device native build and signing checks.
- [ ] Align the selected deployment configuration with the actual panel output directory.
- [ ] Validate database restoration and catalog freshness monitoring in the deployment environment.

## Operations and backend

- [ ] Add structured request logging and graceful shutdown.
- [ ] Separate ingestion freshness from physical TLE epoch in health reporting.
- [ ] Evaluate a typed timestamp migration for `epoch_date`.
- [ ] Coordinate independently triggered ingestion jobs if multiple API processes or CLI schedulers are deployed.
- [ ] Define an API compatibility policy before offering third-party integrations.

## Performance investigations

- [ ] Evaluate GPU-compressed Earth textures using target-device VRAM measurements.
- [ ] Profile canvas size reads and altitude-color updates before optimizing them.
- [ ] Benchmark observer and sky tools on representative mobile hardware.

## Potential capabilities

- [ ] Offline behavior with explicit catalog age and stale-data handling.
- [ ] Pass notifications, subscriptions, and a backend scheduler.
- [ ] Production Universal Links / App Links association files.
- [ ] End-user accounts and saved observers, if product scope requires them.

Use issue templates for concrete bug reports and feature proposals. Product access and commercial licensing are separate decisions from technical implementation.
