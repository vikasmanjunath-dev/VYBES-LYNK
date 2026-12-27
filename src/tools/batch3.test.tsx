import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadTool } from '../lib/tools/store';
import Bus from './BusTool';
import Data from './DataTool';
import Eligibility from './EligibilityTool';
import Fees from './FeesTool';
import Help from './HelpTool';
import Jobs from './JobsTool';
import Newcomer from './NewcomerTool';
import Points from './PointsTool';
import Resume from './ResumeTool';
import SafeWalk from './SafeWalkTool';
import { click, show, type } from './testkit';

const share = vi.hoisted(() => vi.fn(async () => 'shared'));
vi.mock('../lib/share', () => ({ shareOrCopy: share }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ userId: 'me', profile: { full_name: 'Asha', branch: 'CSE', year: 2, age: 19, interests: ['Chess'] } }) }));
vi.mock('../lib/api', () => ({ api: { timetable: { get: async () => ({ share: false, slots: [] }) } } }));
beforeEach(() => localStorage.clear());
const again = (el: React.ReactElement) => { document.body.innerHTML = ''; show(el); };

describe('batch 3 screens', () => {
  it('S16 adds a route and time', () => {
    show(<Bus />); type('Route', 'KSRTC 5'); click('Add'); type('Bus time', '08:30'); click('Add time');
    again(<Bus />); expect(screen.getAllByText(/next/i).length).toBeGreaterThan(0);
  });
  it('S17 call links', () => { show(<Help />); expect(screen.getByRole('link', { name: /112/ })).toHaveAttribute('href', 'tel:112'); });
  it('S18 refuses without a company', () => {
    show(<Jobs />); click('Add'); expect(screen.getByRole('alert')).toBeInTheDocument();
    type('Company', 'Acme'); click('Add'); again(<Jobs />); expect(screen.getByText('Acme')).toBeInTheDocument();
  });
  it('S19 prefills name, never age', () => {
    show(<Resume />); type('Skills', 'C++');
    again(<Resume />); expect(screen.getByRole('heading', { name: 'Asha' })).toBeInTheDocument();
    expect(document.getElementById('resume-sheet')!.textContent).not.toContain('19');
  });
  it('S20 overdue fee', () => {
    show(<Fees />); click('Add'); expect(screen.getByRole('alert')).toBeInTheDocument();
    type('Fee or scholarship', 'Hostel'); type('Due date', '2020-01-01'); click('Add');
    again(<Fees />); expect(screen.getByText(/overdue/i)).toBeInTheDocument();
  });
  it('S21 says which rule fails', () => { show(<Eligibility />); type('Minimum CGPA', '8'); expect(screen.getByRole('status').textContent).toMatch(/CGPA/); });
  it('S22 points never go below zero left', () => {
    show(<Points />); type('Activity', 'NSS'); type('Points', '150'); click('Add');
    again(<Points />); expect(screen.getByText(/0 points left/i)).toBeInTheDocument();
  });
  it('S23 shares the typed message without location', () => {
    const geo = vi.fn(); Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: geo } });
    show(<SafeWalk />); type('Message when leaving', 'Leaving lab'); click(/share: i am leaving/i);
    expect(share).toHaveBeenCalledWith({ text: 'Leaving lab' }, 'Leaving lab'); expect(geo).not.toHaveBeenCalled();
  });
  it('S24 ticks persist and links are routes', () => {
    show(<Newcomer />); screen.getAllByRole('checkbox')[0]!.click();
    again(<Newcomer />); expect(screen.getByText(/1 of 8/)).toBeInTheDocument();
    for (const a of screen.getAllByRole('link', { name: /open/i })) expect(a.getAttribute('href')).toMatch(/^\/(profile|find|circles|events|study|safety|tools\/help)$/);
  });
  it('S26 refuses a bad file', async () => {
    show(<Data />);
    const file = new File(['nope'], 'x.json'); Object.defineProperty(file, 'text', { value: async () => 'nope' });
    const input = screen.getByLabelText('Import a backup file') as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: [file] }); fireEvent.change(input);
    fireEvent.click(await screen.findByRole('button', { name: /replace/i }));
    expect(await screen.findByText(/not a backup/i)).toBeInTheDocument();
    expect(loadTool('me', 'todo', [])).toEqual([]);
  });
});
