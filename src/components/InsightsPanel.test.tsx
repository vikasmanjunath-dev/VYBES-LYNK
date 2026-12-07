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
});
