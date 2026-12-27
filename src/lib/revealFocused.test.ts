import { describe, expect, it, vi } from 'vitest';
import { revealFocused } from './revealFocused';

describe('the box being typed in, when the keyboard shrinks the screen', () => {
  it('is scrolled into view; other focused things are left alone', () => {
    const view = new EventTarget();
    const stop = revealFocused(view);
    const input = document.body.appendChild(document.createElement('input'));
    input.scrollIntoView = vi.fn();
    input.focus();
    view.dispatchEvent(new Event('resize'));
    expect(input.scrollIntoView).toHaveBeenCalledWith({ block: 'center' });

    const button = document.body.appendChild(document.createElement('button'));
    button.scrollIntoView = vi.fn();
    button.focus();
    view.dispatchEvent(new Event('resize'));
    expect(button.scrollIntoView).not.toHaveBeenCalled();
    stop();
  });
});
