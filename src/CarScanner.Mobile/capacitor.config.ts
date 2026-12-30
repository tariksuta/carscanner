import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.carscanner.mobile',
  appName: 'CarScanner',
  webDir: 'www',
  server: {
    androidScheme: 'https',
  },
};

export default config;
