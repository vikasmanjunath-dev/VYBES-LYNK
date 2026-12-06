import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { Circle } from '../lib/types';
import { CircleCard } from './CircleCard';
import { CircleEditor } from './CircleEditor';

const base: Circle = {
  id: 'c1', name: 'Robotics Club', description: 'Build things', topic: 'tech', member_count: 1, meet_at: null, meet_note: null,
  created_at: '2027-01-01T00:00:00Z', is_member: false, my_role: null, owner_id: 'o', owner_name: 'Asha', is_full: false, joined_at: null,
};
const card = (c: Partial<Circle>) => render(<MemoryRouter><CircleCard circle={{ ...base, ...c }} /></MemoryRouter>);

describe('CircleCard', () => {
  it('is one link to the circle, with singular member count', () => {
    card({});
    expect(screen.getByRole('link', { name: 'Robotics Club' })).toHaveAttribute('href', '/circles/c1');
    expect(screen.getByText(/1 member$/)).toBeInTheDocument();
  });
  it('shows ownership / joined / full states', () => {
    const { unmount } = card({ is_member: true, my_role: 'owner', member_count: 3 });
    expect(screen.getByText('You own this')).toBeInTheDocument();
    expect(screen.getByText(/3 members/)).toBeInTheDocument();
    unmount();
    const u2 = card({ is_member: true, my_role: 'member' });
    expect(screen.getByText('Joined')).toBeInTheDocument();
    u2.unmount();
    card({ is_full: true });
    expect(screen.getByText('Full')).toBeInTheDocument();
  });
  it('shows an upcoming meet-up but hides a past one', () => {
    const future = new Date(Date.now() + 2 * 86400000).toISOString();
    const { container, unmount } = card({ meet_at: future });
    expect(container.querySelector('svg.lucide-calendar-days')).not.toBeNull();
    unmount();
    const past = new Date(Date.now() - 3 * 86400000).toISOString();
    const r = card({ meet_at: past });
    expect(r.container.querySelector('svg.lucide-calendar-days')).toBeNull();
  });
});

describe('CircleEditor', () => {
  it('create: needs a valid name, then sends the draft and closes', async () => {
    const onCreate = vi.fn(async () => {}); const onClose = vi.fn();
    render(<CircleEditor open onClose={onClose} onCreate={onCreate} />);
    const submit = screen.getByRole('button', { name: 'Create circle' });
    expect(submit).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'A' } });
    expect(submit).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Chess Club' } });
    fireEvent.change(screen.getByLabelText('Topic'), { target: { value: 'social' } });
    expect(submit).toBeEnabled();
    fireEvent.click(submit);
    await waitFor(() => expect(onCreate).toHaveBeenCalledWith({ name: 'Chess Club', description: '', topic: 'social' }));
    expect(onClose).toHaveBeenCalled();
  });
  it('shows a friendly error and stays open when the server refuses', async () => {
    const onCreate = vi.fn(async () => { throw new Error('boom'); }); const onClose = vi.fn();
    render(<CircleEditor open onClose={onClose} onCreate={onCreate} />);
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Chess Club' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create circle' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
  it('edit: moderators cannot change the topic; saves description and meet-up', async () => {
    const onSave = vi.fn(async () => {});
    render(<CircleEditor open onClose={() => {}} circle={{ ...base, is_member: true, my_role: 'mod' }} onSave={onSave} />);
    expect(screen.queryByLabelText(/^Name/)).toBeNull();
    expect(screen.getByLabelText('Topic')).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Where / what to bring'), { target: { value: '  Lab 3 ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith({ description: 'Build things', topic: 'tech', meet_at: null, meet_note: 'Lab 3' }));
  });
});
