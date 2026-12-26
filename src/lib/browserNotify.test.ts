import { afterEach, describe, expect, it, vi } from 'vitest';
import { deviceNotify } from './browserNotify';

const hidden = (v: boolean) => Object.defineProperty(document, 'hidden', { configurable: true, get: () => v });
const worker = (reg: unknown) => Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { getRegistration: async () => reg } });
const stub = (ctor: (t: string, o: unknown) => void, permission = 'granted') => {
  const N = vi.fn(function (t: string, o: unknown) { ctor(t, o); });
  vi.stubGlobal('Notification', Object.assign(N, { permission }));
  return N;
};
afterEach(() => { vi.unstubAllGlobals(); hidden(false); delete (navigator as { serviceWorker?: unknown }).serviceWorker; });

describe('deviceNotify', () => {
  it('only when allowed and the app is in the background', () => {
    const N = stub(() => undefined);
    deviceNotify('a'); expect(N).not.toHaveBeenCalled();
    hidden(true); deviceNotify('a', 'b'); expect(N).toHaveBeenCalledOnce();
    stub(() => undefined, 'denied'); deviceNotify('a');
    expect(N).toHaveBeenCalledOnce();
  });
  it('uses the service worker where the browser forbids the constructor (Android)', async () => {
    stub(() => { throw new TypeError('Illegal constructor'); });
    const showNotification = vi.fn(async () => undefined);
    worker({ showNotification });
    hidden(true);
    deviceNotify('New message', 'Open the chat');
    await vi.waitFor(() => expect(showNotification).toHaveBeenCalledWith('New message', expect.objectContaining({ body: 'Open the chat', tag: 'New message' })));
  });
  it('stays quiet when there is no worker either', async () => {
    stub(() => { throw new TypeError('no'); });
    worker(undefined);
    hidden(true);
    expect(() => deviceNotify('x')).not.toThrow();
  });
});
