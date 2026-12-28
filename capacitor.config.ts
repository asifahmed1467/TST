import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.tst.hub',
  appName: 'TST Hub',
  webDir: 'dist',
  backgroundColor: '#000000',
  android: { allowMixedContent: false, adjustMarginsForEdgeToEdge: 'force' },
  plugins: {
    SplashScreen: { launchShowDuration: 0, backgroundColor: '#000000', showSpinner: false },
    StatusBar: { style: 'DARK', backgroundColor: '#00000000', overlaysWebView: true },
  },
};

export default config;
