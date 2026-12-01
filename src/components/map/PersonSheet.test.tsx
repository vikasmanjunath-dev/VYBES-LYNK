import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { MotionProvider } from '../../lib/motion';
import type { ActivePerson } from '../../lib/types';
import { PersonSheet } from './PersonSheet';

vi.mock('../RelationActions', () => ({ RelationActions: ({ sendLabel }: { sendLabel: string }) => <button>{sendLabel}</button> }));
vi.mock('../SafetyActions', () => ({ SafetyActions: () => <button>Block</button> }));

const person = { id: 'p1', full_name: 'Aarav Joshi', avatar_url: null, branch: 'CSE', course: 'B.E.', year: 3, interests: ['music'], vibes: ['Coder'], bio: null, age: 20, last_seen: '', lat: 12.8, lng: 77.5 } as unknown as ActivePerson;
const mount = (isMe = false, onClose = vi.fn(), onDetent = vi.fn()) => ({ onClose, onDetent, ...render(<MotionProvider><MemoryRouter><PersonSheet person={person} isMe={isMe} onClose={onClose} onDetent={onDetent} /></MemoryRouter></MotionProvider>) });

describe('person sheet', () => {
  it('opens at the lowest (30 %) detent and reports it', () => {
    const { onDetent } = mount();
    expect(screen.getByTestId('person-sheet')).toHaveAttribute('data-detent', '0.3');
    expect(onDetent).toHaveBeenCalledWith(0.3);
    expect(screen.getByTestId('sheet-handle')).toBeInTheDocument(); // drag handle / grabber
  });
  it('shows name, course, year, branch, vibes and interests - and the Send Request action', () => {
    mount();
    expect(screen.getByTestId('sheet-name')).toHaveTextContent('Aarav Joshi');
    expect(screen.getByText(/B\.E\. · Year 3 · CSE/)).toBeInTheDocument();
    expect(screen.getByText('Coder')).toBeInTheDocument();
    expect(screen.getByText('#music')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send Request' })).toBeInTheDocument();
  });
  it('never shows USN, email or phone', () => {
    mount();
    const t = screen.getByTestId('person-sheet').textContent ?? '';
    expect(t).not.toMatch(/1[A-Z]{2}\d{2}[A-Z]{2,3}\d{3}/i);
    expect(t).not.toContain('@');
  });
  it('closes from the close button', () => {
    const { onClose } = mount();
    fireEvent.click(screen.getByRole('button', { name: 'Close card' }));
    expect(onClose).toHaveBeenCalled();
  });
  it('shows a self message instead of Send Request for me', () => {
    mount(true);
    expect(screen.queryByRole('button', { name: 'Send Request' })).toBeNull();
    expect(screen.getByText(/how others see you/i)).toBeInTheDocument();
  });
  it('is a 380 px floating card on desktop', () => {
    window.matchMedia = vi.fn().mockImplementation((q: string) => ({ matches: q.includes('768'), media: q, addEventListener: vi.fn(), removeEventListener: vi.fn() })) as unknown as typeof window.matchMedia;
    mount();
    expect(screen.getByTestId('person-sheet').className).toContain('w-[380px]');
    expect(screen.getByTestId('person-sheet')).not.toHaveAttribute('data-detent');
  });
});
