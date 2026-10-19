# Data sources and attribution

ToolenMap's application license does not replace the licenses or terms of upstream libraries, datasets, or bundled third-party assets.

## Catalogs

| Source | Use in ToolenMap | Recorded terms |
| --- | --- | --- |
| [CelesTrak](https://celestrak.org/) | Satellite groups and TLE orbital elements | Follow upstream access and redistribution terms |
| [SatNOGS DB](https://db.satnogs.org/) / Libre Space Foundation | Transmitter frequencies, modes, and metadata | CC BY-SA 4.0, as recorded in the existing project attribution |
| [HYG Database v4.4](https://codeberg.org/astronexus/hyg), David Nash / Astronexus | Star positions, magnitudes, and designations | CC BY-SA 4.0, as recorded in ingestion metadata |

The HYG catalog incorporates Hipparcos, Yale Bright Star, and Gliese catalog information. The ingestion client pins its archive URL and SHA-256 checksum. Converted star snapshots preserve their recorded data license and attribution.

Imported SatNOGS and HYG data retain their own terms, including attribution and share-alike requirements. They are not relicensed under the application's noncommercial license.

## Libraries

Key libraries credited by the application include satellite.js, Astronomy Engine, Three.js, and React. Dependency versions and their transitive packages are recorded in the package lockfiles. Preserve the notices required by the specific dependencies included in a distributed build.

## Bundled visual assets

The repository includes Earth textures under `frontend/src/assets/Textures/` and `frontend/public/textures/planets/`. The existing attribution page states that their upstream license is not recorded. The provenance of `frontend/src/assets/countryOutlines.json` also needs to be documented before a redistribution grant is asserted.

Record the original source, author, license, and any required notices for each externally sourced asset before publishing a distributable release. Assets without established permissions are excluded from the application license grant; exclusion does not itself establish permission to publish them.

Brand artwork and ToolenMap / LYSEP names do not grant trademark rights under the project license.

## In-application notices

- [Attribution page](../frontend/public/legal/attribution.html)
- [Privacy page](../frontend/public/legal/privacy.html)
- Map credit strip in `frontend/src/components/Map/ThreeScene/ui/AttributionStrip.tsx`

Keep repository notices and in-application attribution consistent when replacing a source or asset. The [root NOTICE](../NOTICE) describes the application license scope.
