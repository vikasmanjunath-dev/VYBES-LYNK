import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import QrCode from './QrCode';

describe('QrCode', () => {
  it('draws an accessible SVG with modules and a quiet zone, the same every time', () => {
    const { container, rerender } = render(<QrCode value="https://vybes.example/signup" label="QR code for sign-up" />);
    const svg = screen.getByRole('img', { name: 'QR code for sign-up' });
    const d1 = container.querySelector('path')!.getAttribute('d')!;
    expect(d1.length).toBeGreaterThan(200);
    expect(svg.getAttribute('viewBox')).toMatch(/^-4 -4 (\d+) \1$/);
    rerender(<QrCode value="https://vybes.example/signup" label="QR code for sign-up" />);
    expect(container.querySelector('path')!.getAttribute('d')).toBe(d1);
    rerender(<QrCode value="https://vybes.example/other" label="QR code for sign-up" />);
    expect(container.querySelector('path')!.getAttribute('d')).not.toBe(d1);
  });
  it('the module grid is square and only has 1x1 dark cells inside it', () => {
    const { container } = render(<QrCode value="hello" label="x" />);
    const n = Number(container.querySelector('svg')!.getAttribute('viewBox')!.split(' ')[2]) - 8;
    const cells = [...container.querySelector('path')!.getAttribute('d')!.matchAll(/M(\d+) (\d+)h1v1h-1z/g)].map((m) => [Number(m[1]), Number(m[2])]);
    expect(cells.length).toBeGreaterThan(50);
    expect(cells.every(([x, y]) => x! >= 0 && y! >= 0 && x! < n && y! < n)).toBe(true);
  });
});
