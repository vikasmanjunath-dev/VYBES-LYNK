import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { MotionProvider } from '../lib/motion';
import type { CampusEvent, Teamup } from '../lib/types';
import { EventCard } from './EventCard';
import { TeamupCard } from './TeamupCard';

afterEach(() => sessionStorage.clear());

/** A card says "Unsent draft" only while the chat holding that draft can still be opened. */
const marked = (card: React.ReactNode) => {
  const view = render(<MotionProvider><MemoryRouter>{card}</MemoryRouter></MotionProvider>);
  const found = screen.queryByText('Unsent draft') !== null;
  view.unmount();
  return found;
};
const draft = (key: string) => sessionStorage.setItem(`vl-ss:draft:${key}`, JSON.stringify('half a message'));
const event = (over: Partial<CampusEvent>) => ({ id: 'e1', title: 'Talk', category: 'tech', phase: 'upcoming', starts_at: '2027-01-10T10:00:00Z', ends_at: null, venue: '', going_count: 1, capacity: null, my_rsvp: 'going', is_mine: false, friends_going: 0, friend_names: [], ...over }) as unknown as CampusEvent;
const post = (over: Partial<Teamup>) => ({ id: 't1', title: 'Team', kind: 'project', details: '', subject: '', slots: 2, accepted_count: 0, status: 'open', expires_at: '2027-01-10T10:00:00Z', is_mine: false, my_response: 'accepted', author_name: 'A', author_branch: 'CSE', author_year: 2, ...over }) as unknown as Teamup;

describe('unsent draft marker', () => {
  it('shows on an event only for someone who can still open its chat', () => {
    draft('event:e1');
    expect(marked(<EventCard event={event({})} />)).toBe(true);
    expect(marked(<EventCard event={event({ phase: 'cancelled' })} />)).toBe(false);
    expect(marked(<EventCard event={event({ my_rsvp: null })} />)).toBe(false);
  });
  it('shows on a team-up only for its owner and accepted members', () => {
    draft('teamup:t1');
    expect(marked(<TeamupCard post={post({})} />)).toBe(true);
    expect(marked(<TeamupCard post={post({ is_mine: true, my_response: null })} />)).toBe(true);
    expect(marked(<TeamupCard post={post({ my_response: null })} />)).toBe(false);
  });
});
