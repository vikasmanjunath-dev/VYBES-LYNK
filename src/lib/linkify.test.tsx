import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MessageBubble } from '../components/MessageBubble';
import { hasLink, Linkify } from './linkify';

const links = (text: string, query: string | null = null) => [...render(<p><Linkify text={text} query={query} /></p>).container.querySelectorAll('a')];

describe('Linkify', () => {
  it('links only http and https, keeping the address visible', () => {
    const [a, ...rest] = links('see https://example.com/a?b=1. not javascript:alert(1) or ftp://x.y or www.z.com');
    expect(rest).toEqual([]);
    expect(a!.getAttribute('href')).toBe('https://example.com/a?b=1');
    expect(a!.textContent).toBe('https://example.com/a?b=1');
    expect(a!.target).toBe('_blank');
    expect(a!.rel).toBe('noopener noreferrer');
  });
  it('keeps brackets that belong to the address and drops the sentence ones', () =>
    expect(links('(http://a.org/x_(y))').map((a) => a.textContent)).toEqual(['http://a.org/x_(y)']));
  it('still marks searched words inside and outside links', () => {
    const { container } = render(<p><Linkify text="notes at http://notes.in/x" query="notes" /></p>);
    expect(container.querySelectorAll('mark')).toHaveLength(2);
  });
  it('keeps a link outside the message button, with its own actions button', () => {
    const toggle = vi.fn();
    render(<MessageBubble linked={hasLink('http://a.in')} photo={null} className="b" open={false} onToggle={toggle}><a href="http://a.in">x</a></MessageBubble>);
    expect(screen.getByRole('link').closest('button')).toBeNull();
    fireEvent.click(screen.getByRole('button'));
    expect(toggle).toHaveBeenCalled();
  });
});
