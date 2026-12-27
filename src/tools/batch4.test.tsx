import { act, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Backlog from './BacklogTool';
import Calm from './CalmTool';
import Contacts from './ContactsTool';
import Focus from './FocusTool';
import Habits from './HabitsTool';
import Library from './LibraryTool';
import Notes from './NotesTool';
import Pick from './PickTool';
import Qr from './QrTool';
import StudyPlan from './StudyPlanTool';
import { click, show, type } from './testkit';
import Todo from './TodoTool';
import Words from './WordsTool';

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ userId: 'me', profile: null }) }));
vi.mock('../lib/api', () => ({ api: { timetable: { get: async () => ({ share: false, slots: [] }) } } }));
beforeEach(() => localStorage.clear());
const again = (el: React.ReactElement) => { document.body.innerHTML = ''; show(el); };
const refused = () => expect(screen.getByRole('alert')).toBeInTheDocument();

describe('batch 4 screens', () => {
  it('S27 undo restores in place', () => {
    show(<Todo />);
    for (const x of ['one', 'two']) { type('Task', x); click('Add'); }
    click('Remove: one'); click('Undo'); again(<Todo />);
    expect(screen.getAllByRole('listitem')[0]).toHaveTextContent('one');
  });
  it('S28 counts down from the clock', () => {
    vi.useFakeTimers({ now: 0 }); show(<Focus />); click('Start');
    act(() => { vi.advanceTimersByTime(26 * 60_000); });
    expect(screen.getByText(/take a break/i)).toBeInTheDocument(); expect(screen.getByText(/25 min today/i)).toBeInTheDocument(); vi.useRealTimers();
  });
  it('S29 needs subjects', () => { show(<StudyPlan />); expect(screen.getByText(/add subjects/i)).toBeInTheDocument(); });
  it('S30 cleared move out', () => {
    show(<Backlog />); click('Add'); refused(); type('Subject', 'M3'); type('Semester', '3'); click('Add');
    screen.getByRole('checkbox', { name: 'Cleared' }).click(); again(<Backlog />); expect(screen.getByText(/0 to clear/i)).toBeInTheDocument();
  });
  it('S31 book', () => { show(<Library />); click('Add'); refused(); type('Book', 'CLRS'); type('Due date', '2020-01-01'); click('Add'); again(<Library />); expect(screen.getByText(/fine so far/i)).toBeInTheDocument(); });
  it('S32 note', () => { show(<Notes />); click('Add'); refused(); type('Note title', 'Heap'); type('Note', 'tree'); click('Add'); again(<Notes />); expect(screen.getByText('Heap')).toBeInTheDocument(); });
  it('S33 bad number gets no link', () => {
    show(<Contacts />); type('Who', 'Mum'); type('Number', 'call me'); click('Add'); refused();
    type('Number', '+91 90000 00000'); click('Add'); again(<Contacts />);
    expect(screen.getByRole('link', { name: /90000/ })).toHaveAttribute('href', 'tel:+919000000000');
  });
  it('S34 habit', () => { show(<Habits />); type('Habit', 'Read'); click('Add'); screen.getByRole('checkbox').click(); again(<Habits />); expect(screen.getByText(/1 day streak/i)).toBeInTheDocument(); });
  it('S35 low mood offers help', () => { show(<Calm />); click('Very low'); click('Low'); again(<Calm />); expect(screen.getByRole('link', { name: /help/i })).toBeInTheDocument(); expect(screen.getByRole('button', { name: 'Low' })).toHaveAttribute('aria-pressed', 'true'); });
  it('S36 refuses empty names', () => { show(<Pick />); click('Pick one'); refused(); type('Names, one per line', 'a'); click('Pick one'); expect(screen.getByText('Picked: a')).toBeInTheDocument(); });
  it('S37 live count', () => { show(<Words />); type('Your text', 'two words.'); expect(screen.getByRole('status')).toHaveTextContent('2'); });
  it('S38 long text', async () => { show(<Qr />); type('Text or link', 'x'.repeat(3000)); expect(await screen.findByText(/too long/i)).toBeInTheDocument(); type('Text or link', 'hi'); expect(await screen.findByTestId('qr')).toBeInTheDocument(); });
});
