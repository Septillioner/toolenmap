import type { CapacitorConfig } from '@capacitor/cli';

const APP_ID = 'io.github.septillioner.toolenmap';
const APP_NAME = 'ToolenMap';
const WEB_DIR = 'dist';
const ANDROID_SCHEME = 'https';
const BACKGROUND_COLOR = '#000000';

const config: CapacitorConfig = {
  appId: APP_ID,
  appName: APP_NAME,
  webDir: WEB_DIR,
  server: {
    androidScheme: ANDROID_SCHEME,
  },
  android: {
    backgroundColor: BACKGROUND_COLOR,
  },
  ios: {
    backgroundColor: BACKGROUND_COLOR,
  },
};

export default config;
