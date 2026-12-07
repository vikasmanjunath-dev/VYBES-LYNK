import { api } from './api';
import { isNative } from './native';

/** A notification may only open a screen of this app. "//host" and "/\\host" both leave it, so they are refused. */
export const isAppPath = (url: unknown): url is string => typeof url === 'string' && /^\/(?![/\\])[^\\\s]*$/.test(url);

/**
 * Registers this phone for push notifications (native app only, and only when VITE_PUSH_ENABLED=true,
 * which you set after adding Firebase: docs/ops/PUSH.md). Safe to call on every sign-in.
 */
export async function registerPush(): Promise<void> {
  if (!isNative || import.meta.env.VITE_PUSH_ENABLED !== 'true') return;
  try {
    const { PushNotifications } = await import('@capacitor/push-notifications');
    const { Capacitor } = await import('@capacitor/core');
    const perm = await PushNotifications.requestPermissions();
    if (perm.receive !== 'granted') return;
    await PushNotifications.removeAllListeners();
    await PushNotifications.addListener('registration', (t) => {
      void api.push.register(t.value, Capacitor.getPlatform() === 'ios' ? 'ios' : 'android').catch(() => undefined);
    });
    await PushNotifications.addListener('pushNotificationActionPerformed', (a) => {
      const url = (a.notification.data as { url?: unknown } | undefined)?.url;
      if (isAppPath(url)) window.location.assign(url);
    });
    await PushNotifications.register();
  } catch { /* push is optional: never block the app */ }
}
