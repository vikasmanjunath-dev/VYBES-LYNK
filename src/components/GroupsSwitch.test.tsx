import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '../lib/api';
import { GroupsSwitch } from './GroupsSwitch';

const show = () => render(<MemoryRouter><GroupsSwitch current="circles" /></MemoryRouter>);
afterEach(() => vi.restoreAllMocks());

describe('GroupsSwitch feed switch (D-108)', () => {
  it('offers the feed when it is on', async () => {
    vi.spyOn(api.feed, 'enabled').mockResolvedValue(true);
    show();
    expect(await screen.findByText('Feed')).toBeInTheDocument();
  });
  it('hides the feed when it is off or cannot be read', async () => {
    const spy = vi.spyOn(api.feed, 'enabled').mockRejectedValue(new Error('no function'));
    show();
    await vi.waitFor(() => expect(spy).toHaveBeenCalled());
    expect(screen.queryByText('Feed')).not.toBeInTheDocument();
  });
});
