import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ on: {} as Record<string, (e: never) => void>, exit: vi.fn(), close: vi.fn(async () => {}), auth: vi.fn(async () => true) }));
vi.mock('./native', () => ({ isNative: true, NATIVE_SCHEME: 'com.vybeslynk.app' }));
vi.mock('./api', () => ({ api: { auth: { handleAuthUrl: h.auth } } }));
vi.mock('@capacitor/app', () => ({ App: { addListener: vi.fn(async (n: string, f: (e: never) => void) => { h.on[n] = f; }), exitApp: h.exit } }));
vi.mock('@capacitor/browser', () => ({ Browser: { close: h.close } }));
vi.mock('./shell', () => ({ Shell: { paint: vi.fn(async () => {}) } }));
vi.mock('@capacitor/status-bar', () => ({ StatusBar: { setStyle: vi.fn(async () => {}) }, Style: { Dark: 'DARK', Light: 'LIGHT' } }));
vi.mock('@capacitor/splash-screen', () => ({ SplashScreen: { hide: vi.fn(async () => {}) } }));

import { initNative } from './nativeInit';

const back = (canGoBack: boolean) => (h.on.backButton as (e: { canGoBack: boolean }) => void)({ canGoBack });
const open = (url: string) => (h.on.appUrlOpen as (e: { url: string }) => void)({ url });

describe('inside the Android app', () => {
  beforeEach(async () => { vi.clearAllMocks(); document.body.innerHTML = ''; await initNative(); });

  it('the back button closes what is open first, then goes back, and only leaves from the first screen', () => {
    const goBack = vi.spyOn(window.history, 'back').mockImplementation(() => {});
    const panel = document.body.appendChild(document.createElement('div'));
    panel.setAttribute('role', 'dialog');
    let closed = 0;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { closed++; panel.remove(); } };
    document.addEventListener('keydown', onKey);
    back(true);
    expect([closed, goBack.mock.calls.length]).toEqual([1, 0]);
    back(true);
    expect(goBack).toHaveBeenCalledTimes(1);
    back(false);
    expect(h.exit).toHaveBeenCalledTimes(1);
    document.removeEventListener('keydown', onKey);
    goBack.mockRestore();
  });
  it('takes only its own sign-in links', async () => {
    open('https://evil.example/#access_token=x');
    expect(h.auth).not.toHaveBeenCalled();
    open('com.vybeslynk.app://auth?code=abc');
    expect(h.auth).toHaveBeenCalledWith('com.vybeslynk.app://auth?code=abc');
    await vi.waitFor(() => expect(h.close).toHaveBeenCalled());
  });
});
