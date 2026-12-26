import { api } from './api';
import { isNative } from './native';
import { within } from './within';

/** A notification may only open a screen of this app. "//host" and "/\\host" both leave it, so they are refused. */
export const isAppPath = (url: unknown): url is string => typeof url === 'string' && /^\/(?![/\\])[^\\\s]*$/.test(url);

const TOKEN_KEY = 'vl-push-token';
/** Set once this phone has really registered; only then is it safe to call the native plugin again. */
const DEVICE_KEY = 'vl-push-device';
/** Sign-out does not wait longer than this for the server. */
const FORGET_MS = 3000;

/**
 * Asks the phone to delete its push token, also after a session has expired. Only on a phone that has registered:
 * without Firebase configured the native plugin crashes the whole app, which no try/catch here can stop.
 * Deleting the token needs a network on Firebase's side, so an offline sign-out may not take effect.
 */
export async function dropDevicePush(): Promise<void> {
  if (!isNative || import.meta.env.VITE_PUSH_ENABLED !== 'true') return;
  try {
    if (localStorage.getItem(DEVICE_KEY) !== '1') return;
    const { PushNotifications } = await import('@capacitor/push-notifications');
    await within(FORGET_MS, PushNotifications.unregister());
    localStorage.removeItem(DEVICE_KEY);
  } catch { /* never blocks sign-out */ }
}

/** Removes this phone's token from the server while the session still allows it, then from the phone. Never blocks sign-out. */
export async function forgetPush(): Promise<void> {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    if (token) {
      await within(FORGET_MS, api.push.unregister(token));
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch { /* offline or slow: the server drops the token when it next fails to deliver, or after 90 days */ }
  await dropDevicePush();
}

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
      try { localStorage.setItem(TOKEN_KEY, t.value); localStorage.setItem(DEVICE_KEY, '1'); } catch { /* storage full or blocked */ }
      void api.push.register(t.value, Capacitor.getPlatform() === 'ios' ? 'ios' : 'android').catch(() => undefined);
    });
    await PushNotifications.addListener('pushNotificationActionPerformed', (a) => {
      const url = (a.notification.data as { url?: unknown } | undefined)?.url;
      if (isAppPath(url)) window.location.assign(url);
    });
    await PushNotifications.register();
  } catch { /* push is optional: never block the app */ }
}
