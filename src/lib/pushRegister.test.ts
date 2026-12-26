import { afterEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ on: new Map<string, (x: unknown) => void>(), perm: 'granted', register: vi.fn(), server: vi.fn(() => Promise.resolve()) }));
vi.mock('./native', () => ({ isNative: true }));
vi.mock('./api', () => ({ api: { push: { register: h.server, unregister: vi.fn() } } }));
vi.mock('@capacitor/core', () => ({ Capacitor: { getPlatform: () => 'android' } }));
vi.mock('@capacitor/push-notifications', () => ({ PushNotifications: {
  requestPermissions: async () => ({ receive: h.perm }), removeAllListeners: async () => undefined,
  addListener: async (name: string, fn: (x: unknown) => void) => { h.on.set(name, fn); }, register: h.register,
} }));

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); h.on.clear(); h.perm = 'granted'; h.register.mockClear(); h.server.mockClear(); localStorage.clear(); });
const start = async () => { vi.stubEnv('VITE_PUSH_ENABLED', 'true'); await (await import('./push')).registerPush(); };

describe('registerPush', () => {
  it('saves the token on the phone and the server', async () => {
    await start();
    h.on.get('registration')!({ value: 'tok' });
    expect(h.server).toHaveBeenCalledWith('tok', 'android');
    expect(localStorage.getItem('vl-push-token')).toBe('tok');
    expect(h.register).toHaveBeenCalled();
  });
  it('a tapped notification opens only screens of this app', async () => {
    const assign = vi.fn();
    vi.stubGlobal('location', { assign });
    await start();
    const tap = (url: string) => h.on.get('pushNotificationActionPerformed')!({ notification: { data: { url } } });
    tap('//evil.example'); tap('https://evil.example');
    expect(assign).not.toHaveBeenCalled();
    tap('/chat/a');
    expect(assign).toHaveBeenCalledWith('/chat/a');
  });
  it('does nothing more when permission is refused', async () => {
    h.perm = 'denied';
    await start();
    expect(h.register).not.toHaveBeenCalled();
  });
});
