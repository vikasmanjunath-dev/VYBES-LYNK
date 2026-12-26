import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '../lib/api';
import { ReportPhotos } from './ReportPhotos';

afterEach(() => { vi.restoreAllMocks(); });

describe('reported photos in the moderator queue', () => {
  it('fetches nothing until the moderator asks, then shows each photo and says when one fails', async () => {
    const url = vi.spyOn(api.media, 'url').mockImplementation(async (p) => (p === 'a' ? 'blob:a' : null));
    render(<ReportPhotos photos={[{ path: 'a', note: 'he keeps sending these' }, { path: 'b', note: null }]} />);
    expect(screen.getByText('he keeps sending these')).toBeInTheDocument();
    expect(url).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Show 2 reported photos' }));
    expect(await screen.findByRole('img', { name: 'Reported chat photo 1 of 2' })).toHaveAttribute('src', 'blob:a');
    expect(screen.getByRole('alert')).toHaveTextContent('Reported chat photo 2 of 2 could not be opened.');
    url.mockImplementation(async (p) => `blob:${p}`);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('img', { name: 'Reported chat photo 2 of 2' })).toHaveAttribute('src', 'blob:b');
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Enlarge: Reported chat photo 1 of 2' }));
    expect(screen.getByRole('img', { name: 'Reported chat photo 1 of 2, full size' })).toHaveAttribute('src', 'blob:a');
  });
  it('shows nothing for a report without a photo', () => {
    const { container } = render(<ReportPhotos photos={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
