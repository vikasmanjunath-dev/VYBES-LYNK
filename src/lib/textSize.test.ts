import { beforeEach, describe, expect, it } from 'vitest';
import { applyTextSize, isTextSize, loadTextSize, saveTextSize } from './textSize';

beforeEach(() => { localStorage.clear(); document.documentElement.style.fontSize = ''; });

describe('text size', () => {
  it('defaults, validates and ignores junk', () => {
    expect(loadTextSize()).toBe('default');
    localStorage.setItem('vl-textsize', 'huge');
    expect(loadTextSize()).toBe('default');
    expect(isTextSize('large')).toBe(true);
    expect(isTextSize(3)).toBe(false);
  });
  it('scales the root size, remembers the choice and resets cleanly', () => {
    saveTextSize('large');
    expect(document.documentElement.style.fontSize).toBe('112.5%');
    expect(loadTextSize()).toBe('large');
    applyTextSize('xlarge');
    expect(document.documentElement.style.fontSize).toBe('125%');
    saveTextSize('default');
    expect(document.documentElement.style.fontSize).toBe('');
    expect(localStorage.getItem('vl-textsize')).toBeNull();
  });
});
