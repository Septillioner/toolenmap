# Mobile applications

The Capacitor 8 projects in `frontend/android/` and `frontend/ios/` package the map application. The admin panel is deployed separately.

| Setting | Value |
| --- | --- |
| Display name | ToolenMap |
| Application / bundle ID | `io.github.septillioner.toolenmap` |
| Web output | `frontend/dist` |
| Android WebView origin | `https://localhost` |
| iOS WebView origin | `capacitor://localhost` |

## Configure native mode

Set the production HTTPS endpoints in `frontend/.env.native` or an ignored `frontend/.env.native.local` override:

```dotenv
VITE_API_BASE_URL=https://your-domain.example/api
VITE_PUBLIC_SITE_URL=https://your-domain.example
```

The public site URL keeps share links pointed at the web map rather than the WebView origin. Configure the backend allowlist for the web and native origins:

```dotenv
CORS_ORIGINS=https://your-domain.example,https://localhost,capacitor://localhost
```

An empty allowlist supports same-origin web requests but does not enable cross-origin native requests. Native builds add the configured absolute API origin to the generated CSP.

## Commands

Run from the repository root after installing dependencies:

```sh
npm --prefix frontend run build:native
npm --prefix frontend run cap:sync
npm --prefix frontend run cap:android
npm --prefix frontend run cap:ios
```

`cap:sync` builds native mode and copies it into the platform projects. The platform commands also synchronize before opening Android Studio or Xcode. Synchronization leaves `frontend/dist` configured for native API calls; rebuild with `npm --prefix frontend run build` before deploying that directory as the website.

## Platform requirements

For Android, use Android Studio with the JDK required by the checked-in Android Gradle plugin and SDK 36. The current plugin is AGP 8.13.0 and the minimum Android SDK is 24. Ensure `JAVA_HOME`, the Android SDK, and local signing configuration are valid on the build machine.

iOS compilation requires macOS and Xcode. Configure an Apple signing team and the bundle ID in the platform project. Store distribution also requires the relevant developer account and signing assets.

## Native bridges

- Geolocation uses the Capacitor plugin on native platforms and browser location on the web, with an approximate GeoIP fallback.
- Sharing uses the native share bridge with a clipboard fallback.
- App startup configures the status bar and handles incoming URLs through the existing view-state parser.
- Device orientation and POV camera use web APIs. Platform manifests include location, motion, and camera descriptions / permissions.

Incoming-URL handling is implemented; production Universal Links / App Links still require host association files and platform configuration.

## Device validation

1. Confirm map startup, renderer fallback, and satellite worker operation.
2. Load satellite lists and the optional star catalog from the production API.
3. Test granted and denied location, motion, and camera permissions.
4. Test observer POV, target locking, zoom, and the camera overlay on a physical device.
5. Share a view and verify that the link uses the public HTTPS site.
6. Check safe-area layout, rotation, and background / foreground resume.
7. Build and sign a release package through the platform IDE.

The repository does not include push notifications, scheduled pass alerts, or offline catalogs. Web install metadata is provided, but there is no service worker.
