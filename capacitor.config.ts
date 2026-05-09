import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.ammahomepickles.app',
  appName: 'Amma Home Foods',
  webDir: 'dist',
  server: {
    url: 'http://192.168.0.100:8080',
    cleartext: true
  }
};

export default config;