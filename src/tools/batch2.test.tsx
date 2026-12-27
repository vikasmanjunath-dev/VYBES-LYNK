import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DueToday } from '../components/DueToday';
import Attendance from './AttendanceTool';
import Budget from './BudgetTool';
import Cards from './CardsTool';
import Due from './DueTool';
import Revision from './RevisionTool';
import Split from './SplitTool';
import { click, show, type } from './testkit';
import Today from './TodayTool';

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ userId: 'me', profile: null }) }));
vi.mock('../lib/api', () => ({ api: { timetable: { get: async () => ({ share: false, slots: [] }) }, events: { list: async () => [] } } }));
beforeEach(() => localStorage.clear());
const again = (el: React.ReactElement) => { document.body.innerHTML = ''; show(el); };

describe('batch 2 screens', () => {
  it('S06 asks for an exam and syllabus first', () => { show(<Revision />); expect(screen.getByText(/add an exam and a syllabus/i)).toBeInTheDocument(); });
  it('S07 deck, card and a refused import', () => {
    show(<Cards />);
    type('Deck name', 'Bio'); click('Add'); type('Front', 'q'); type('Back', 'a'); click('Add');
    type('Paste a shared deck', 'junk'); click('Import');
    expect(screen.getAllByRole('alert').length).toBeGreaterThan(0);
    again(<Cards />); expect(screen.getByText('Bio')).toBeInTheDocument();
  });
  it('S08 adds, refuses without a date, shows on the dashboard', async () => {
    show(<DueToday />); expect(screen.queryByRole('link')).toBeNull();
    again(<Due />); type('Title', 'Record'); click('Add'); expect(screen.queryByRole('checkbox')).toBeNull();
    type('Due date', '2020-01-01'); click('Add');
    expect(screen.getByText(/overdue/i)).toBeInTheDocument();
    again(<DueToday />); expect(await screen.findByText(/Record/)).toBeInTheDocument();
  });
  it('S09 empty timetable and S11 refusal', async () => {
    show(<Today />);
    expect(await screen.findByText(/no classes added/i)).toBeInTheDocument();
    click('Share free times');
    expect((await screen.findAllByText(/no classes added/i)).length).toBeGreaterThan(1);
  });
  it('S13 budget', () => {
    show(<Budget />);
    type('Amount', '-2'); click('Add'); expect(screen.getByRole('alert')).toBeInTheDocument();
    type('Amount', '50'); type('Note', 'tea'); click('Add');
    again(<Budget />); expect(screen.getByText(/tea/)).toBeInTheDocument();
  });
  it('S14 leave panel', () => {
    show(<Attendance />); type('Subject', 'M'); click('Add'); click('Mon');
    type('Leave from', '2026-01-05'); type('Leave to', '2026-01-05');
    expect(screen.getByText(/M: 0% after leave/)).toBeInTheDocument();
  });
  it('S15 split', () => { show(<Split />); type('Total amount', '100'); type('People', '3'); expect(screen.getByText(/33\.34/)).toBeInTheDocument(); });
});
