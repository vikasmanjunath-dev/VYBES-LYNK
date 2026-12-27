import { api } from './api';
import { AUTH_ERROR_EVENT } from './authEvents';
import { isNative, NATIVE_SCHEME } from './native';
import { closeTopOverlay } from './overlays';
import { revealFocused } from './revealFocused';
import { syncSystemBars } from './theme';

/** One-time setup inside the mobile app: status bar, splash, Android back button, and the Google sign-in return link. No-op in a browser. */
export async function initNative(): Promise<void> {
  if (!isNative) return;
  // the website's offline cache is not needed (and can serve stale files) inside the app shell
  try { (await navigator.serviceWorker?.getRegistrations())?.forEach((r) => void r.unregister()); } catch { /* ignore */ }
  const [{ App }, { Browser }, { SplashScreen }] = await Promise.all([
    import('@capacitor/app'), import('@capacitor/browser'), import('@capacitor/splash-screen'),
  ]);
  const dark = document.documentElement.classList.contains('dark');   // theme-init.js has applied the person's choice
  await syncSystemBars(dark);
  void App.addListener('backButton', ({ canGoBack }) => {
    if (closeTopOverlay()) return;
    if (canGoBack) window.history.back(); else void App.exitApp();
  });
  void App.addListener('appUrlOpen', ({ url }) => {
    if (!url.startsWith(`${NATIVE_SCHEME}://`)) return;
    void api.auth.handleAuthUrl(url).catch((e) => { window.dispatchEvent(new CustomEvent(AUTH_ERROR_EVENT, { detail: e })); }).finally(() => { void Browser.close().catch(() => undefined); });
  });
  if (window.visualViewport) revealFocused(window.visualViewport);
  await SplashScreen.hide().catch(() => undefined);
}
