import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Modal } from '../components/ui/Modal';
import { closeTopOverlay } from './overlays';

function Stack({ under, over }: { under: () => void; over: () => void }) {
  const [top, setTop] = useState(true);
  return (
    <>
      <Modal open onClose={under} title="Under"><button type="button">a</button></Modal>
      <Modal open={top} onClose={() => { setTop(false); over(); }} title="Over"><button type="button">b</button></Modal>
    </>
  );
}

describe('closeTopOverlay (the Android back button)', () => {
  it('says there is nothing to close on a plain screen', () => {
    render(<p>page</p>);
    expect(closeTopOverlay()).toBe(false);
  });
  it('closes an open dialog', () => {
    const close = vi.fn();
    render(<Modal open onClose={close} title="T">x</Modal>);
    expect(closeTopOverlay()).toBe(true);
    expect(close).toHaveBeenCalledTimes(1);
  });
  it('closes only the top one of two stacked dialogs, one press each', () => {
    const under = vi.fn(), over = vi.fn();
    render(<Stack under={under} over={over} />);
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(over).toHaveBeenCalledTimes(1);
    expect(under).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog', { name: 'Over' })).toBeNull();
    expect(closeTopOverlay()).toBe(true);
    expect(under).toHaveBeenCalledTimes(1);
  });
});
