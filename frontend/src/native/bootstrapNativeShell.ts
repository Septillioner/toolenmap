import { App as CapacitorApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { isNativePlatform } from '../utils/nativePlatform';

const STATUS_BAR_BACKGROUND = '#000000';

/**
 * Native shell bootstrap: dark status bar to match the black scene, and a
 * deep-link listener that reuses the existing shareable-view query contract
 * (`?sat=&tool=passes&…`). Push-notification taps will route through the same
 * path in a later phase — no subscription backend here.
 */
export const bootstrapNativeShell = async (): Promise<void> => {
    if (!isNativePlatform()) {
        return;
    }

    try {
        await StatusBar.setStyle({ style: Style.Dark });
        await StatusBar.setBackgroundColor({ color: STATUS_BAR_BACKGROUND });
    } catch {
        // Status bar styling is best-effort on some Android OEMs / iOS overlays.
    }

    await CapacitorApp.addListener('appUrlOpen', (event) => {
        try {
            const opened = new URL(event.url);
            const next = `${opened.pathname}${opened.search}${opened.hash}`;
            if (next !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
                window.history.pushState({}, '', next);
                window.dispatchEvent(new PopStateEvent('popstate'));
            }
        } catch {
            // Ignore malformed deep links.
        }
    });
};
