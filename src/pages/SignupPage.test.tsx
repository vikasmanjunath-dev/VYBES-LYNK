import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { MotionProvider } from '../lib/motion';
import SignupPage from './SignupPage';

const setup = () => render(<MotionProvider><MemoryRouter><SignupPage /></MemoryRouter></MotionProvider>);
const type = (label: string | RegExp, v: string) => fireEvent.change(screen.getByLabelText(label), { target: { value: v } });

beforeEach(() => localStorage.clear());

describe('sign-up form validation states', () => {
  it('submitting empty shows an error on every required field', async () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: /sign up/i }));
    await waitFor(() => expect(screen.getAllByRole('alert').length).toBeGreaterThanOrEqual(6));
    for (const f of ['Full name', 'College email', 'USN', 'Password']) expect(screen.getByLabelText(f)).toHaveAttribute('aria-invalid', 'true');
  });
  it('rejects a non-college email, a malformed USN, a short password and under-18 age', async () => {
    setup();
    type('Full name', 'Tara Test'); type('College email', 'tara@gmail.com'); type('USN', 'BAD'); type('Age', '17'); type('Password', 'abc');
    fireEvent.click(screen.getByRole('button', { name: /sign up/i }));
    await waitFor(() => expect(screen.getByLabelText('College email')).toHaveAttribute('aria-invalid', 'true'));
    expect(screen.getByLabelText('USN')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Age')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Password')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getAllByText(/18 or older/).length).toBeGreaterThan(0);
  });
  it('requires the terms checkbox', async () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: /sign up/i }));
    await waitFor(() => expect(screen.getByText(/accept the Terms/i)).toBeInTheDocument());
  });
});
