# Capacitor / store apps

Native shells live under `frontend/android/` and `frontend/ios/` (Capacitor 8). Same React + Three.js SPA as the web build; admin `panel/` is not packaged. App id `com.lysep.toolenmap`, display name ToolenMap, `webDir` `dist`, Android scheme `https` → WebView origin `https://localhost`.

## Commands

```bash
cd frontend
npm run build          # web/nginx: relative VITE_API_BASE_URL=/api
npm run build:native   # Capacitor: loads .env.native (absolute API + public site URL)
npm run cap:sync       # build:native + npx cap sync
npm run cap:android    # sync + open Android Studio
npm run cap:ios        # sync + open Xcode (requires macOS)
```

`cap:sync` leaves `frontend/dist` in **native** mode (absolute API). Always run `npm run build` again before copying `dist/` to the nginx web root.

Edit [`frontend/.env.native`](frontend/.env.native) before shipping: `VITE_API_BASE_URL` and `VITE_PUBLIC_SITE_URL` must match the production HTTPS host. Backend `CORS_ORIGINS` must allow the public site **and** Capacitor origins, e.g. `https://toolenmap.lysep.com,https://localhost,capacitor://localhost`. Empty CORS stays same-origin-only and blocks the native app.

CSP (`vite.config.ts`): production/native builds inject `connect-src` with `'self'` plus the absolute API origin when `VITE_API_BASE_URL` is absolute. Web `/api` builds keep `connect-src 'self'`.

## Native bridges (this phase)

- Geolocation: `@capacitor/geolocation` when `Capacitor.isNativePlatform()`, else browser Geolocation → GeoIP (`observerLocation.ts`).
- Share / Copy view: `@capacitor/share` with clipboard fallback (`shareText.ts`); shareable href uses `VITE_PUBLIC_SITE_URL` so `capacitor://` / `https://localhost` never leak (`publicSiteUrl.ts` + `viewUrl.ts`).
- Status bar + deep link: `bootstrapNativeShell.ts` (`@capacitor/status-bar`, `@capacitor/app` `appUrlOpen` → existing `?sat=&tool=…` popstate contract). Push/local notifications intentionally not wired yet.
- Gyro + POV camera stay on Web APIs (`DeviceOrientationEvent` / `getUserMedia`); Capacitor secure context satisfies the existing `isSecureContext` gates. iOS Info.plist + AndroidManifest declare Location / Camera / Motion usage strings aligned with `public/legal/privacy.html`.

## Deferred (next phases)

- `@capacitor/push-notifications`, device tokens, end-user auth, pass subscriptions, backend pass scheduler / FCM+APNs. Pass math remains client `satellitePasses.ts` until that phase.
- Offline TLE / service worker still deferred (same reason as PWA).
- Universal Links / App Links host association files — deep-link listener is ready; store DNS/AASA/assetlinks is operator follow-up.

## Manual validation checklist

### Android (Windows + Android Studio)

Requires **JDK 17+** (Capacitor 8 / current AGP) with a valid `JAVA_HOME`. This Windows workspace currently has Java 8 on PATH and a stale `JAVA_HOME` pointing at a missing `jdk-17` directory — install Temurin/Oracle JDK 17+, set `JAVA_HOME`, then assemble. Also need Android SDK + a device or emulator.

1. Set production host in `frontend/.env.native` and matching `CORS_ORIGINS` on the API.
2. `cd frontend && npm run cap:android` (or `cap:sync` then open `android/` in Android Studio).
3. Run debug on a physical device (preferred for gyro/camera).
4. Smoke: scene WebGL2/WebGPU fallback, satellite worker + list fetch, star catalog optional load, Home geolocation permission, POV gyro toggle, POV camera toggle, Copy view / share sheet produces `https://…` URL (not localhost), safe-area HUD, background/foreground resume, release/bundle build (`Generate Signed Bundle`).

### iOS (macOS + Xcode only)

Windows cannot compile iOS. On a Mac:

1. Same `.env.native` + CORS as Android.
2. `cd frontend && npm run cap:ios` (CocoaPods / SPM as Capacitor prompts).
3. Signing: Apple Developer team, bundle id `com.lysep.toolenmap`.
4. Same smoke list as Android; confirm Info.plist location/camera/motion prompts; TestFlight or device run.

Icons: Android mipmaps and splash tiles were generated from `public/icons/icon-512.png` / `icon-maskable-512.png` and black splash; regenerate after brand changes. iOS AppIcon set updated from the same 512 source when present.
