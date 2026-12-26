import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { MotionProvider } from '../../lib/motion';
import { safeImageUrl } from './Avatar';
import { Button } from './Button';
import { Segmented } from './Chip';
import { TextField, SelectField } from './Field';
import { Modal } from './Modal';
import { Toggle } from './Toggle';

const wrap = (ui: React.ReactElement) => render(<MotionProvider>{ui}</MotionProvider>);

describe('TextField states', () => {
  it('links the label, shows a hint, and has no error semantics by default', () => {
    wrap(<TextField label="Full name" hint="As on your ID" />);
    const input = screen.getByLabelText('Full name');
    expect(input).toHaveAttribute('aria-invalid', 'false');
    expect(input).toHaveAccessibleDescription('As on your ID');
  });
  it('announces an error (role=alert), marks the field invalid and points at the message', () => {
    wrap(<TextField label="College email" error="Use your college email." />);
    const input = screen.getByLabelText('College email');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('Use your college email.');
    expect(input).toHaveAccessibleDescription('Use your college email.');
    expect(screen.getByRole('alert').className).toContain('shake'); // 240 ms shake on error
  });
  it('supports disabled and select fields', () => {
    wrap(<><TextField label="Locked" disabled /><SelectField label="Branch"><option>CSE</option></SelectField></>);
    expect(screen.getByLabelText('Locked')).toBeDisabled();
    expect(screen.getByLabelText('Branch')).toHaveValue('CSE');
  });
});

describe('Button states', () => {
  it('fires clicks, and is inert when disabled or loading', () => {
    const on = vi.fn();
    wrap(<><Button onClick={on}>Go</Button><Button disabled onClick={on}>Off</Button><Button loading onClick={on}>Busy</Button></>);
    fireEvent.click(screen.getByText('Go'));
    fireEvent.click(screen.getByText('Off'));
    fireEvent.click(screen.getByText('Busy'));
    expect(on).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Busy').closest('button')).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByText('Off').closest('button')?.className).toContain('disabled:opacity-40');
  });
});

describe('Toggle and Segmented', () => {
  it('Toggle is a switch that reports its state', () => {
    const Demo = () => { const [v, setV] = useState(false); return <Toggle label="Go live" checked={v} onChange={setV} />; };
    wrap(<Demo />);
    const sw = screen.getByRole('switch', { name: 'Go live' });
    expect(sw).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(sw);
    expect(sw).toHaveAttribute('aria-checked', 'true');
  });
  it('Segmented is a radiogroup with one checked option', () => {
    const Demo = () => { const [v, setV] = useState<'a' | 'b'>('a'); return <Segmented label="Mode" value={v} onChange={setV} options={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]} />; };
    wrap(<Demo />);
    expect(screen.getByRole('radio', { name: 'A' })).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByRole('radio', { name: 'B' }));
    expect(screen.getByRole('radio', { name: 'B' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: 'A' })).toHaveAttribute('aria-checked', 'false');
  });
});

describe('Modal', () => {
  it('is a labelled dialog, focuses inside, and Esc closes it', () => {
    const close = vi.fn();
    wrap(<Modal open onClose={close} title="Share your location?"><button>Agree</button></Modal>);
    expect(screen.getByRole('dialog', { name: 'Share your location?' })).toBeInTheDocument();
    expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(close).toHaveBeenCalled();
  });
  it('opens a form on its first text field, not the close button', () => {
    wrap(<Modal open onClose={() => {}} title="F"><button>Other</button><input aria-label="Name" /></Modal>);
    expect(document.activeElement).toBe(screen.getByLabelText('Name'));
  });
  it('does not skip a list that comes before the text box', () => {
    wrap(<Modal open onClose={() => {}} title="R"><select aria-label="Reason"><option>a</option></select><textarea aria-label="More" /></Modal>);
    expect(document.activeElement).toBe(screen.getByLabelText('Reason'));
  });
  it('freezes the page while open, also with two dialogs, and releases it on close', () => {
    const root = document.documentElement;
    const one = wrap(<Modal open onClose={() => {}} title="A"><button>x</button></Modal>);
    const two = wrap(<Modal open onClose={() => {}} title="B"><button>y</button></Modal>);
    expect(root.classList.contains('vl-lock')).toBe(true);
    one.unmount();
    expect(root.classList.contains('vl-lock')).toBe(true);
    two.unmount();
    expect(root.classList.contains('vl-lock')).toBe(false);
  });
});

describe('safeImageUrl (S-02 allow-list)', () => {
  const P = 'https://x.supabase.co/storage/v1/object/public/avatars/';
  const UID = '00000000-0000-4000-8000-000000000001';
  it('accepts only our own bucket, in a uid folder', () => {
    expect(safeImageUrl(`${P}${UID}/avatar-1.jpg`, P)).toBe(`${P}${UID}/avatar-1.jpg`);
    for (const bad of [
      'https://evil.example/pixel.png', `${P}../x.png`, `${P}${UID}/a.png?track=1`, `${P}${UID}/sub/a.png`, `${P}not-a-uid/a.png`,
      'http://x.supabase.co/storage/v1/object/public/avatars/' + UID + '/a.png', 'javascript:alert(1)', 'data:image/png;base64,AAAA', '',
    ]) expect(safeImageUrl(bad, P), bad).toBeNull();
  });
  it('allows local blob: previews in any mode', () => {
    expect(safeImageUrl('blob:http://localhost/abc', P)).toBe('blob:http://localhost/abc');
  });
  it('demo mode (no Supabase URL) accepts only blob: and data:image, never remote hosts', () => {
    expect(safeImageUrl('data:image/png;base64,AAAA', '')).toBe('data:image/png;base64,AAAA');
    expect(safeImageUrl('data:image/svg+xml;base64,AAAA', '')).toBeNull();
    expect(safeImageUrl('https://evil.example/x.png', '')).toBeNull();
  });
  it('null / undefined give null', () => {
    expect(safeImageUrl(null, P)).toBeNull();
    expect(safeImageUrl(undefined, P)).toBeNull();
  });
});

describe('Segmented keyboard', () => {
  it('has one tab stop and arrows move the choice, wrapping', () => {
    const onChange = vi.fn();
    render(<Segmented label="x" value="a" onChange={onChange} options={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]} />);
    const [a, b] = screen.getAllByRole('radio');
    expect([a!.tabIndex, b!.tabIndex]).toEqual([0, -1]);
    fireEvent.keyDown(a!, { key: 'ArrowLeft' });
    expect(onChange).toHaveBeenCalledWith('b');
    expect(document.activeElement).toBe(b);
  });
});

describe('Modal focus trap', () => {
  it('brings Tab back when focus has dropped to the page behind (a busy or removed button)', () => {
    render(<Modal open onClose={() => undefined} title="Send"><button type="button">Send now</button></Modal>);
    (document.activeElement as HTMLElement).blur();
    fireEvent.keyDown(document.body, { key: 'Tab' });
    expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true);
  });
});
