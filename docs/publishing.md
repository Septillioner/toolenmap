# Publishing and releases

## Repository identity

Use **ToolenMap** as the repository and product display name. npm package names use lowercase `toolenmap`, `toolenmap-backend`, `toolenmap-frontend`, and `toolenmap-panel` to follow npm naming conventions. Native application IDs use `io.github.septillioner.toolenmap`.

Canonical source:

```text
https://github.com/Septillioner/toolenmap
```

Suggested GitHub description:

> Interactive 3D satellite map with orbital tracking, observer tools, sky view, and an operations panel.

Suggested topics: `satellite`, `satellite-tracking`, `threejs`, `webgpu`, `react`, `typescript`, `astronomy`, `capacitor`, `postgresql`.

## Before a public release

1. Resolve asset provenance listed in [data sources](data-sources.md) before distributing assets whose permissions are unknown.
2. Review tracked files and Git history for secrets, production credentials, private data, and machine-specific artifacts. Operator deploy files, `.env` files, and disposable root `tmp_*` / `probe_*` files must remain untracked. Ignoring a previously committed file does not remove earlier versions from history.
3. Run the checks below and inspect the resulting diff.
4. Keep the MIT License and third-party [NOTICE](../NOTICE) in the repository root.

```sh
npm run install:all
npm test
npm run build
git diff --check
git status --short
```

Keep actual server directories, SSH identity settings, and deployment credentials in ignored local files. Examples in the repository should contain generic paths only.

The default branch is `master`. The supplied CI runs for pushes to `master` and `main` and for pull requests.

## Included GitHub files

- Root README and documentation index.
- MIT License and separate third-party notice.
- Contribution and security reporting guidance.
- Bug report, feature request, and pull request templates.
- CI that scans history for secrets, rejects tracked operator configuration, runs backend tests, and builds both web applications on Node.js 22.

The source is available under the MIT License. Third-party catalogs and bundled assets retain their own terms.

## Release artifacts

A source repository, a deployed website, and store packages are separate publications. For a web release, deploy both static outputs and the API using [the deployment guide](deployment.md). For native packages, follow [the mobile guide](mobile.md). Do not upload `.env` files, database files, signing keys, or local build caches as release assets.
