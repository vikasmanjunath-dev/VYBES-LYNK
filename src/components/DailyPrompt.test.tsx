import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { MotionProvider } from '../lib/motion';
import { ToastProvider } from '../context/ToastContext';
import { DailyPrompt } from './DailyPrompt';

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ userId: 'me', profile: { id: 'me', interests: [] }, refreshProfile: vi.fn() }) }));

describe('daily question', () => {
  // long Kannada answers pushed the dashboard 8 px past a 360 px screen
  it('lets the two answers wrap onto a second line', () => {
    render(<MotionProvider><MemoryRouter><ToastProvider><DailyPrompt /></ToastProvider></MemoryRouter></MotionProvider>);
    expect(screen.getByTestId('daily-prompt').querySelector('button')!.parentElement!.className).toContain('flex-wrap');
  });
});
