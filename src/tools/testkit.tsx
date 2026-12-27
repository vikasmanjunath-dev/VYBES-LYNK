import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { ToastProvider } from '../context/ToastContext';
import { MotionProvider } from '../lib/motion';

export const show = (el: ReactElement) => render(<MotionProvider><MemoryRouter><ToastProvider>{el}</ToastProvider></MemoryRouter></MotionProvider>);
export const type = (label: string | RegExp, value: string) => fireEvent.change(screen.getAllByLabelText(label)[0]!, { target: { value } });
export const click = (name: string | RegExp) => fireEvent.click(screen.getAllByRole('button', { name })[0]!);
