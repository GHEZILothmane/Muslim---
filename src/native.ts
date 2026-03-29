import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Geolocation } from '@capacitor/geolocation';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { App } from '@capacitor/app';
import { Preferences } from '@capacitor/preferences';
import { Device } from '@capacitor/device';

export const isNative = Capacitor.isNativePlatform();
export const isMobile = isNative || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

/**
 * Initialize native platform features
 */
export async function initNative() {
  if (!isNative) return;

  try {
    // Hide splash screen after app is ready
    await SplashScreen.hide();

    // Set status bar style
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: '#0b1220' });
    await StatusBar.show();

    // Request notification permissions
    const perm = await LocalNotifications.requestPermissions();
    console.log('Notification permission:', perm);

    // Handle back button (Android)
    App.addListener('backButton', ({ canGoBack }) => {
      if (!canGoBack) {
        App.exitApp();
      }
    });

    // Handle app state changes
    App.addListener('appStateChange', ({ isActive }) => {
      if (isActive) {
        // Refresh data when app comes back to foreground
        window.dispatchEvent(new Event('appResume'));
      }
    });
  } catch (e) {
    console.error('Native init error:', e);
  }
}

/**
 * Get device GPS location
 */
export async function getDeviceLocation(): Promise<{ lat: number; lon: number } | null> {
  if (!isNative) return null;

  try {
    const coords = await Geolocation.getCurrentPosition({
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 300000, // 5 min cache
    });
    return {
      lat: coords.coords.latitude,
      lon: coords.coords.longitude,
    };
  } catch (e) {
    console.error('Geolocation error:', e);
    return null;
  }
}

/**
 * Watch device location
 */
export function watchLocation(callback: (coords: { lat: number; lon: number } | null) => void) {
  if (!isNative) return () => {};

  let watchIdRef: string | undefined;
  Geolocation.watchPosition(
    { enableHighAccuracy: true, timeout: 10000 },
    (pos) => {
      if (pos && pos.coords) {
        callback({ lat: pos.coords.latitude, lon: pos.coords.longitude });
      } else {
        callback(null);
      }
    }
  ).then((id) => {
    watchIdRef = id;
  });

  return () => {
    if (watchIdRef) {
      Geolocation.clearWatch({ id: watchIdRef });
    }
  };
}

/**
 * Schedule local notifications for prayer times
 */
export async function schedulePrayerTimesNotifications(timings: {
  Fajr: string;
  Dhuhr: string;
  Asr: string;
  Maghrib: string;
  Isha: string;
}) {
  if (!isNative) return;

  try {
    // Cancel all existing notifications
    const pending = await LocalNotifications.getPending();
    for (const n of pending.notifications) {
      await LocalNotifications.cancel({ notifications: [{ id: n.id }] });
    }

    const prayerNames: Record<string, { title: string; body: string }> = {
      Fajr: { title: 'Fajr - الفجر', body: 'حان وقت صلاة الفجر' },
      Dhuhr: { title: 'Dhuhr - الظهر', body: 'حان وقت صلاة الظهر' },
      Asr: { title: 'Asr - العصر', body: 'حان وقت صلاة العصر' },
      Maghrib: { title: 'Maghrib - المغرب', body: 'حان وقت صلاة المغرب' },
      Isha: { title: 'Isha - العشاء', body: 'حان وقت صلاة العشاء' },
    };

    const now = new Date();
    const notifications = Object.entries(prayerNames).map(([key, info], i) => {
      const timeStr = timings[key as keyof typeof timings];
      const [h, m] = timeStr.split(':').map(Number);
      const time = new Date(now);
      time.setHours(h, m, 0, 0);
      if (time < now) time.setDate(time.getDate() + 1);

      return {
        id: i + 1,
        title: info.title,
        body: info.body,
        schedule: { at: time },
        sound: 'default',
        attachments: [],
        actionTypeId: '',
        extra: null,
      };
    });

    await LocalNotifications.schedule({ notifications });
  } catch (e) {
    console.error('Schedule prayer times error:', e);
  }
}

/**
 * Cancel all prayer notifications.
 */
export async function cancelPrayerTimesNotifications() {
  if (!isNative) return;

  try {
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length === 0) return;

    await LocalNotifications.cancel({
      notifications: pending.notifications.map((notification) => ({ id: notification.id })),
    });
  } catch (e) {
    console.error('Cancel prayer notifications error:', e);
  }
}

/**
 * Trigger haptic feedback
 */
export async function haptic(style: 'light' | 'medium' | 'heavy' = 'medium') {
  if (!isNative) return;

  try {
    const styleMap = {
      light: ImpactStyle.Light,
      medium: ImpactStyle.Medium,
      heavy: ImpactStyle.Heavy,
    };
    await Haptics.impact({ style: styleMap[style] });
  } catch (e) {
    // ignore
  }
}

/**
 * Get device info
 */
export async function getDeviceInfo() {
  if (!isNative) return { platform: 'web', osVersion: 'N/A', model: 'Browser' };
  try {
    const info = await Device.getInfo();
    return {
      platform: info.platform,
      osVersion: info.osVersion,
      model: info.model,
      manufacturer: info.manufacturer,
    };
  } catch (e) {
    return { platform: 'unknown', osVersion: 'N/A', model: 'Unknown' };
  }
}

/**
 * Store data using Capacitor Preferences (native storage)
 */
export async function nativeSet(key: string, value: string) {
  if (!isNative) {
    localStorage.setItem(key, value);
    return;
  }
  try {
    await Preferences.set({ key, value });
  } catch (e) {
    localStorage.setItem(key, value);
  }
}

export async function nativeGet(key: string): Promise<string | null> {
  if (!isNative) {
    return localStorage.getItem(key);
  }
  try {
    const { value } = await Preferences.get({ key });
    return value;
  } catch (e) {
    return localStorage.getItem(key);
  }
}

export async function nativeRemove(key: string) {
  if (!isNative) {
    localStorage.removeItem(key);
    return;
  }
  try {
    await Preferences.remove({ key });
  } catch (e) {
    localStorage.removeItem(key);
  }
}
