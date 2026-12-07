import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { VerifyMark } from './VerifyMark';

describe('VerifyMark', () => {
  it('shows a red alert for unverified people', () => {
    render(<VerifyMark id="a" level="none" />);
    expect(screen.getByLabelText('Not verified yet')).toBeInTheDocument();
  });
  it('shows a check for verified people', () => {
    render(<VerifyMark id="b" level="email" />);
    expect(screen.getByLabelText('Verified student')).toBeInTheDocument();
  });
});
