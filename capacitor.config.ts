import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.muslim.algeria',
  appName: 'Muslim - مواقيت الصلاة',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    cleartext: true,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 2000,
      launchAutoHide: true,
      backgroundColor: '#0b1220',
      androidSplashResourceName: 'splash',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
      splashFullScreen: true,
      splashImmersive: true,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#0b1220',
    },
    LocalNotifications: {
      smallIcon: 'ic_notification',
      iconColor: '#10B981',
      sound: 'notification.wav',
    },
  },
  android: {
    buildOptions: {
      keystorePath: undefined,
      keystorePassword: '',
      keystoreAlias: '',
    },
  },
  ios: {
    contentInset: 'automatic',
  },
};

export default config;
