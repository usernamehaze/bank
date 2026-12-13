import type { CapacitorConfig } from '@capacitor/cli';

// Wraps the built web app (dist/) as native Android and iOS apps.
// Change appId to a reverse-domain name you own before publishing to the stores.
const config: CapacitorConfig = {
  appId: 'ph.puhunan.app',
  appName: 'Puhunan',
  webDir: 'dist',
  backgroundColor: '#0f766e',
  android: { allowMixedContent: false },
};

export default config;
