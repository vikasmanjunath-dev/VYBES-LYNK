import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { ToastProvider } from '../context/ToastContext';
import { FeedComposer } from './FeedComposer';
import type { FeedKind } from '../lib/types';

const open = (kind: FeedKind) => render(<ToastProvider><FeedComposer kind={kind} onClose={() => {}} onPosted={() => {}} /></ToastProvider>);
beforeEach(() => sessionStorage.clear());

describe('FeedComposer drafts', () => {
  it('keeps a story draft after closing', () => {
    const a = open('story');
    fireEvent.change(screen.getByLabelText('What is happening?'), { target: { value: 'Half written' } });
    a.unmount();
    open('story');
    expect(screen.getByLabelText('What is happening?')).toHaveProperty('value', 'Half written');
  });
  it('never stores a confession', () => {
    open('confession');
    fireEvent.change(screen.getByLabelText('Your confession'), { target: { value: 'something private here' } });
    expect(JSON.stringify(sessionStorage)).not.toContain('private');
    expect(Object.keys(sessionStorage)).toEqual([]);
  });
});
