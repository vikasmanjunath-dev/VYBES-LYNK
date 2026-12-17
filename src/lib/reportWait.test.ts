import { describe, expect, it } from 'vitest';
import { oldestFirst, queueSummary, reportWait } from './reportWait';

const now = Date.parse('2026-12-10T12:00:00Z');
const ago = (h: number) => new Date(now - h * 3600_000).toISOString();

describe('reportWait', () => {
  it('labels minutes, hours and days', () => {
    expect(reportWait(ago(0.5), now)?.label).toBe('waiting under 1 h');
    expect(reportWait(ago(30), now)?.label).toBe('waiting 30 h');
    expect(reportWait(ago(72), now)?.label).toBe('waiting 3 d');
  });
  it('is overdue from 24 h', () => { expect(reportWait(ago(23), now)?.overdue).toBe(false); expect(reportWait(ago(24), now)?.overdue).toBe(true); });
  it('ignores a bad date and a future clock', () => { expect(reportWait('x', now)).toBeNull(); expect(reportWait(ago(-2), now)?.label).toBe('waiting under 1 h'); });
  it('sorts oldest first without changing the input', () => {
    const input = [{ created_at: ago(1) }, { created_at: ago(9) }];
    expect(oldestFirst(input)[0]!.created_at).toBe(ago(9));
    expect(input[0]!.created_at).toBe(ago(1));
  });
  it('summarises the queue', () => expect(queueSummary([{ created_at: ago(1) }, { created_at: ago(40) }], now)).toBe('2 open, 1 waiting over 24 h'));
  it('keeps stalking reports above older ones', () => {
    const out = oldestFirst([{ created_at: ago(50), category: 'spam' }, { created_at: ago(1), category: 'stalking' }, { created_at: ago(5), category: 'stalking' }]);
    expect(out.map((r) => r.created_at)).toEqual([ago(5), ago(1), ago(50)]);
  });
  it('says when the list is capped', () => expect(queueSummary(Array.from({ length: 200 }, () => ({ created_at: ago(1) })), now)).toContain('Only 200 are listed'));
});
