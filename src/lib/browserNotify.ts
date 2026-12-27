/** Optional device alerts while the app is open in a background tab. No server push: nothing leaves the device. */
export function notifyPermission(): NotificationPermission | 'unsupported' {
  return typeof Notification === 'undefined' ? 'unsupported' : Notification.permission;
}
export async function requestNotify(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof Notification === 'undefined') return 'unsupported';
  try { return await Notification.requestPermission(); } catch { return Notification.permission; }
}
export function deviceNotify(title: string, body?: string): void {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted' || !document.hidden) return;
  const options = { body, tag: title, icon: '/pwa-192.png' };
  try { new Notification(title, options); } catch {
    // Android browsers only allow notifications shown by the service worker (public/sw-notify.js handles the tap)
    void navigator.serviceWorker?.getRegistration().then((r) => r?.showNotification(title, options)).catch(() => undefined);
  }
}

/** A sample alert on request, shown even while the app is in front. */
export function testNotify(title: string, body: string): void {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  const options = { body, tag: 'vl-test', icon: '/pwa-192.png' };
  try { new Notification(title, options); } catch {
    void navigator.serviceWorker?.getRegistration().then((r) => r?.showNotification(title, options)).catch(() => undefined);
  }
}
