import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.quickedit.app',
  appName: 'QE',
  webDir: 'dist',
  android: {
    backgroundColor: '#0B0713',
  },
  server: {
    androidScheme: 'https',
  },
};

export default config;
