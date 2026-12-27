import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Attendance from './AttendanceTool';
import Exams from './ExamsTool';
import Gpa from './GpaTool';
import Marks from './MarksTool';
import Syllabus from './SyllabusTool';
import { click, show, type } from './testkit';

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ userId: 'me', profile: null }) }));
beforeEach(() => localStorage.clear());
const persists = (El: () => React.ReactNode, text: RegExp | string) => { document.body.innerHTML = ''; show(<El />); expect(screen.getAllByText(text).length).toBeGreaterThan(0); };

describe('study tools: add, persist, refuse', () => {
  it('S01', () => {
    show(<Attendance />);
    click('Add'); expect(screen.queryByRole('button', { name: 'Present' })).toBeNull();
    type('Subject', 'Maths'); click('Add'); click('Present'); click('Absent');
    persists(Attendance, /50%/);
  });
  it('S02', () => {
    show(<Marks />);
    type('Subject', 'DSA'); type('CIE marks', '99'); click('Add'); expect(screen.queryByText('DSA')).toBeNull();
    type('CIE marks', '30'); click('Add');
    expect(screen.getByText(/check your scheme/i)).toBeInTheDocument();
    persists(Marks, 'DSA');
  });
  it('S03', () => {
    show(<Gpa />);
    type('Course', 'OS'); type('Credits', '4'); type('Grade points', '11'); click('Add'); expect(screen.queryByText('OS')).toBeNull();
    type('Grade points', '9'); click('Add');
    persists(Gpa, /SGPA: 9/);
  });
  it('S04', () => {
    show(<Exams />);
    type('Subject', 'CN'); click('Add'); expect(screen.queryByText('CN')).toBeNull();
    type('Date', '2099-05-01'); click('Add');
    persists(Exams, 'CN');
  });
  it('S05', () => {
    show(<Syllabus />);
    click('Add'); expect(screen.queryByRole('progressbar')).toBeNull();
    type('Subject', 'AI'); click('Add');
    persists(Syllabus, /0% covered/);
  });
});
