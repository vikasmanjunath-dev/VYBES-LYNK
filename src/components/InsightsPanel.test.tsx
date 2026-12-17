import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '../lib/api';
import { ApiError } from '../lib/errors';
import { InsightsPanel } from './InsightsPanel';

afterEach(() => vi.restoreAllMocks());

describe('InsightsPanel', () => {
  it('leaves the app errors section out for a campus moderator', async () => {
    vi.spyOn(api.monitor, 'insights').mockResolvedValue({ days: [], totals: { students: 1, verified: 0, connections: 0, open_reports: 0, errors_today: 0 } });
    vi.spyOn(api.monitor, 'errors').mockRejectedValue(new ApiError('forbidden'));
    render(<InsightsPanel toggle={null} />);
    await screen.findByTestId('insight-totals');
    await waitFor(() => expect(screen.queryByRole('region', { name: 'App errors' })).toBeNull());
  });

  it('shows errors against the pilot budget and flags going over', async () => {
    const day = { day: '2026-12-01', signups: 0, connections: 0, messages: 0, posts: 0, reports: 0, errors: 201 };
    vi.spyOn(api.monitor, 'insights').mockResolvedValue({ days: [day], totals: { students: 1, verified: 0, connections: 0, open_reports: 0, errors_today: 0 } });
    // the error list is capped at 50 fingerprints, so the budget must not be summed from it
    vi.spyOn(api.monitor, 'errors').mockResolvedValue([{ fingerprint: 'f', name: 'E', message: 'm', total: 3, days_seen: 1, route: '/', release: '1', kind: 'error', components: [] }] as never);
    render(<InsightsPanel toggle={null} />);
    expect((await screen.findByTestId('error-budget')).textContent).toBe('201 of 200 pilot error budget in the last 1 day (over budget).');
  });
});
