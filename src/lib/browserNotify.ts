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
  try { new Notification(title, { body, tag: title, icon: '/pwa-192.png' }); } catch { /* some browsers need a service worker */ }
}
