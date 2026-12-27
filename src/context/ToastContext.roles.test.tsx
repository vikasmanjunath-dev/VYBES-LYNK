import { act, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MotionProvider } from '../lib/motion';
import { ToastProvider, useToast } from './ToastContext';

let toast: ReturnType<typeof useToast>['toast'];
function Grab() { toast = useToast().toast; return null; }

describe('how toasts are announced', () => {
  it('an error interrupts the screen reader; news waits its turn', () => {
    render(<MotionProvider><ToastProvider><Grab /></ToastProvider></MotionProvider>);
    act(() => { toast({ title: 'Saved', tone: 'success' }); toast({ title: 'Could not send', tone: 'error' }); });
    expect(screen.getByRole('alert')).toHaveTextContent('Could not send');
    expect(screen.getByRole('status')).toHaveTextContent('Saved');
  });
});
