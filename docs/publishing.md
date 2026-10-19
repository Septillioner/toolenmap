# GitHub publishing

## Repository identity

Use **ToolenMap** as the repository and product display name. npm package names use lowercase `toolenmap`, `toolenmap-backend`, `toolenmap-frontend`, and `toolenmap-panel` to follow npm naming conventions. Native application IDs remain `com.lysep.toolenmap`.

The existing origin is hosted at `https://git.lysep.com/septillioner/ToolenMap`. A GitHub repository is a separate hosting destination. Keep the existing origin and add GitHub as a second remote if both should be maintained.

Suggested GitHub description:

> Interactive 3D satellite map with orbital tracking, observer tools, sky view, and an operations panel.

Suggested topics: `satellite`, `satellite-tracking`, `threejs`, `webgpu`, `react`, `typescript`, `astronomy`, `capacitor`, `postgresql`.

## Prepare the first public push

1. Resolve asset provenance listed in [data sources](data-sources.md) before distributing assets whose permissions are unknown.
2. Review tracked files and Git history for secrets, production credentials, private data, and machine-specific artifacts. Root `pablo.yaml` / `pablo.yml`, `.env` files, and disposable root `tmp_*` / `probe_*` files must remain untracked. Ignoring a previously committed file does not remove earlier versions from history.
3. Run the checks below and inspect the resulting diff.
4. Create an empty GitHub repository named `ToolenMap`. Avoid initializing it with a second README or a conflicting license.
5. Commit the prepared changes, then add the GitHub clone URL as the `github` remote and push the current branch.

```sh
npm run install:all
npm test
npm run build
git diff --check
git status --short
git ls-files pablo.yaml pablo.yml
```

The private-configuration check above should print no filenames. Keep actual server directories, SSH identity settings, and deployment credentials in ignored local files; examples in the repository should contain generic paths only.

The branch in this checkout is currently `master`. Set GitHub's default branch to the branch you publish, or rename it deliberately before publishing. The supplied CI runs for pushes to `master` and `main` and for pull requests.

Example remote setup after creating your repository:

```sh
git remote add github https://github.com/YOUR_ACCOUNT/ToolenMap.git
git push -u github HEAD
```

Replace `YOUR_ACCOUNT` with the actual owner. If the remote already exists, use `git remote set-url github ...`. Repository creation and pushing require working GitHub authentication. Configure it with `gh auth login` if using GitHub CLI.

## Included GitHub files

- Root README and documentation index.
- Standard CC BY-NC-SA 4.0 license and separate third-party notice.
- Contribution and security reporting guidance.
- Bug report, feature request, and pull request templates.
- CI that scans history for secrets, rejects tracked operator configuration, runs backend tests, and builds both web applications on Node.js 22.

The source is available under a noncommercial license. Do not label this repository OSI open source or add a permissive license badge. CC BY-NC-SA permits noncommercial sharing and development with attribution and share-alike conditions; commercial permission must be obtained separately.

## Release artifacts

A source repository, a deployed website, and store packages are separate publications. For a web release, deploy both static outputs and the API using [the deployment guide](deployment.md). For native packages, follow [the mobile guide](mobile.md). Do not upload `.env` files, database files, signing keys, or local build caches as release assets.
