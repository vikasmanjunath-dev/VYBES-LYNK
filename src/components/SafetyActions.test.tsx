import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const block = vi.fn(async () => {});
const report = vi.fn(async () => {});
vi.mock('../lib/api', () => ({ api: { safety: { block: (...a: unknown[]) => block(...(a as [])), report: (...a: unknown[]) => report(...(a as [])) } } }));
vi.mock('../context/SocialContext', () => ({ useSocial: () => ({ reload: async () => {} }) }));
vi.mock('../context/ToastContext', () => ({ useToast: () => ({ toast: () => {} }) }));

import { SafetyActions } from './SafetyActions';

const person = { id: 'p1', full_name: 'Ananya Kulkarni' };
beforeEach(() => { block.mockClear(); report.mockClear(); });

describe('SafetyActions overflow menu (U-01)', () => {
  it('keeps Block and Report out of the card until "More" is opened', async () => {
    render(<SafetyActions person={person} />);
    expect(screen.queryByRole('menuitem')).toBeNull();
    expect(screen.queryByRole('button', { name: /^block/i })).toBeNull();
    const more = screen.getByRole('button', { name: 'More actions for Ananya Kulkarni' });
    expect(more).toHaveAttribute('aria-haspopup', 'menu');
    expect(more).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(more);
    expect(more).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('menuitem', { name: 'Report Ananya Kulkarni' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Block Ananya Kulkarni' })).toBeInTheDocument();
  });

  it('blocking needs a second, explicit confirmation', async () => {
    render(<SafetyActions person={person} />);
    fireEvent.click(screen.getByRole('button', { name: /^more actions/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /^block/i }));
    expect(block).not.toHaveBeenCalled();
    const dialog = await screen.findByRole('dialog', { name: /block ananya/i });
    fireEvent.click(dialog.querySelector('button.danger, [data-autofocus]') as HTMLElement);
    await waitFor(() => expect(block).toHaveBeenCalledWith('p1'));
  });

  it('Escape closes the menu and puts focus back on the trigger', async () => {
    render(<SafetyActions person={person} />);
    const more = screen.getByRole('button', { name: /^more actions/i });
    fireEvent.click(more);
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
    expect(more).toHaveFocus();
  });

  it('clicking outside closes it; arrow keys move between the two items', async () => {
    render(<div><SafetyActions person={person} /><p>elsewhere</p></div>);
    fireEvent.click(screen.getByRole('button', { name: /^more actions/i }));
    const items = screen.getAllByRole('menuitem');
    expect(items[0]).toHaveFocus();
    fireEvent.keyDown(document, { key: 'ArrowDown' });
    expect(items[1]).toHaveFocus();
    fireEvent.keyDown(document, { key: 'ArrowDown' });
    expect(items[0]).toHaveFocus();
    fireEvent.pointerDown(screen.getByText('elsewhere'));
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  });
});
