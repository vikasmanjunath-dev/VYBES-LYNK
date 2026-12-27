import { act, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventPoster, posterUrl } from '../components/EventPoster';
import Convert from './ConvertTool';
import Drill from './DrillTool';
import Interview from './InterviewTool';
import Minutes from './MinutesTool';
import Owe from './OweTool';
import Places from './PlacesTool';
import Planner from './PlannerTool';
import Portfolio from './PortfolioTool';
import Report from './ReportTool';
import Semester from './SemesterTool';
import { click, show, type } from './testkit';
import Timer from './TimerTool';

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ userId: 'me', profile: null }) }));
beforeEach(() => localStorage.clear());
const again = (el: React.ReactElement) => { document.body.innerHTML = ''; show(el); };
const refused = () => expect(screen.getByRole('alert')).toBeInTheDocument();

describe('batch 5 screens', () => {
  it('S39 timer says time is up and laps', () => {
    vi.useFakeTimers({ now: 0 }); show(<Timer />); type('Minutes', '1'); click('Start');
    act(() => { vi.advanceTimersByTime(61_000); }); expect(screen.getByText(/time is up/i)).toBeInTheDocument();
    click('Lap'); expect(screen.getByRole('listitem')).toBeInTheDocument(); vi.useRealTimers();
  });
  it('S40 empty stores show nothing', () => { show(<Report />); expect(screen.getByText(/nothing here yet/i)).toBeInTheDocument(); });
  it('S41 minutes', () => { show(<Minutes />); click('Add'); refused(); type('Meeting', 'Core'); click('Add'); again(<Minutes />); expect(screen.getByText('Core')).toBeInTheDocument(); });
  it('S42 event plan', () => { show(<Planner />); type('Event', 'Fest'); click('Add'); again(<Planner />); click('Open'); type('Item', 'Flex'); type('Planned cost', '100'); click('Add cost'); expect(screen.getByText(/planned ₹100/i)).toBeInTheDocument(); });
  it('S43 poster has no check-in path', async () => {
    expect(posterUrl('e1')).toMatch(/\/events\/e1$/);
    show(<EventPoster id="e1" title="Fest" when="Friday" venue="Hall" />); click('Poster');
    expect(await screen.findByTestId('qr')).toBeInTheDocument(); expect(document.body.innerHTML).not.toContain('checkin');
  });
  it('S44 practice', () => { show(<Interview />); click('Add'); refused(); type('Your question', 'Why us?'); click('Add'); again(<Interview />); expect(screen.getByText('Why us?')).toBeInTheDocument(); });
  it('S45 drill', () => { show(<Drill />); click('Start'); type('Answer', '-1'); click('Check'); expect(screen.getByRole('status')).toHaveTextContent(/answer was/i); });
  it('S46 bad link', () => { show(<Portfolio />); type('Name', 'AWS'); type('Link (https)', 'http://x'); click('Add'); refused(); type('Link (https)', ''); click('Add'); again(<Portfolio />); expect(screen.getByText('AWS')).toBeInTheDocument(); });
  it('S47 past holidays hidden', () => { show(<Places />); type('Holiday', 'Old'); type('Date', '2020-01-01'); click('Add holiday'); type('Holiday', 'New'); type('Date', '2099-01-01'); click('Add holiday'); expect(screen.queryByText('Old')).toBeNull(); expect(screen.getByText('New')).toBeInTheDocument(); });
  it('S48 owe', () => { show(<Owe />); click('Add'); refused(); type('Name', 'Ravi'); type('Amount', '20'); click('Add'); again(<Owe />); expect(screen.getByText(/owes you/i)).toBeInTheDocument(); });
  it('S49 convert', () => { show(<Convert />); type('Value', '1'); expect(screen.getByRole('status')).toHaveTextContent('0.001'); type('Value', 'zz'); refused(); });
  it('S50 refuses end before start', () => { show(<Semester />); type('Semester starts', '2026-05-01'); type('Semester ends', '2026-01-01'); refused(); });
});
