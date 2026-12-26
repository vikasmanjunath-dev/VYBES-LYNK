import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

async function tap(windows) {
  let handler;
  const clients = { matchAll: vi.fn(async () => windows), openWindow: vi.fn(async () => undefined) };
  new Function('self', readFileSync('public/sw-notify.js', 'utf8'))({ clients, addEventListener: (_n, f) => { handler = f; } });
  let done;
  const close = vi.fn();
  handler({ notification: { close }, waitUntil: (p) => { done = p; } });
  await done;
  expect(close).toHaveBeenCalled();
  return clients;
}

describe('notification tap', () => {
  it('focuses the open app', async () => {
    const focus = vi.fn(async () => undefined);
    const clients = await tap([{ focus }]);
    expect(focus).toHaveBeenCalled();
    expect(clients.openWindow).not.toHaveBeenCalled();
  });
  it('opens the app when no window is left', async () => {
    expect((await tap([])).openWindow).toHaveBeenCalledWith('/');
  });
  it('is loaded by the generated worker', () => {
    expect(readFileSync('vite.config.ts', 'utf8')).toContain("importScripts: ['sw-notify.js']");
  });
});
