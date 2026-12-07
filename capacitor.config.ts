import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.vybeslynk.app',
  appName: 'VYBES LYNK',
  webDir: 'dist',
  server: { androidScheme: 'https' },
  plugins: { SplashScreen: { launchShowDuration: 0, backgroundColor: '#000000' } },
};
export default config;
