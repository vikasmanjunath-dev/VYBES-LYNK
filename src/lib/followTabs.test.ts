import { afterEach, describe, expect, it } from 'vitest';
import { followOtherTabs } from './followTabs';

const changed = (key: string, value: string) => { localStorage.setItem(key, value); window.dispatchEvent(new StorageEvent('storage', { key, newValue: value })); };
afterEach(() => { localStorage.clear(); document.documentElement.className = ''; document.documentElement.style.fontSize = ''; });

describe('settings changed in another tab', () => {
  it('apply here until the listener is removed', () => {
    const stop = followOtherTabs();
    changed('vl-theme', 'dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    changed('vl-textsize', 'large');
    expect(document.documentElement.style.fontSize).toBe('112.5%');
    stop();
    changed('vl-theme', 'light');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });
});
