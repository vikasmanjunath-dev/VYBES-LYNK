import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CharsLeft } from './CharsLeft';

describe('CharsLeft', () => {
  it('appears only near the limit', () => {
    const { rerender } = render(<CharsLeft length={899} max={1000} />);
    expect(screen.queryByTestId('chars-left')).toBeNull();
    rerender(<CharsLeft length={950} max={1000} />);
    expect(screen.getByTestId('chars-left').textContent).toBe('50 / 1000');
  });
});
