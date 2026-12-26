import { afterEach, describe, expect, it, vi } from 'vitest';

const unregister = vi.fn().mockResolvedValue(undefined);
vi.mock('@capacitor/push-notifications', () => ({ PushNotifications: { unregister } }));
vi.mock('./native', () => ({ isNative: true }));

const { dropDevicePush } = await import('./push');

afterEach(() => { unregister.mockClear(); vi.unstubAllEnvs(); localStorage.clear(); });

/** Calling the native plugin without Firebase kills the Android app, so it must stay untouched unless push really ran. */
describe('the native push plugin at sign-out', () => {
  it('is not called while push is switched off, which is the default', async () => {
    localStorage.setItem('vl-push-device', '1');
    await dropDevicePush();
    expect(unregister).not.toHaveBeenCalled();
  });
  it('is not called on a phone that never registered, such as a first launch', async () => {
    vi.stubEnv('VITE_PUSH_ENABLED', 'true');
    await dropDevicePush();
    expect(unregister).not.toHaveBeenCalled();
  });
  it('is called once on a registered phone', async () => {
    vi.stubEnv('VITE_PUSH_ENABLED', 'true');
    localStorage.setItem('vl-push-device', '1');
    await dropDevicePush();
    await dropDevicePush();
    expect(unregister).toHaveBeenCalledTimes(1);
  });
});
