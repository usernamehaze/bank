import type { CapacitorConfig } from '@capacitor/cli';

// Wraps the built web app (dist/) as native Android and iOS apps.
// Change appId to a reverse-domain name you own before publishing to the stores.
const config: CapacitorConfig = {
  appId: 'app.centimo',
  appName: 'Centimo',
  webDir: 'dist',
  backgroundColor: '#0f766e',
  android: { allowMixedContent: false },
};

export default config;
