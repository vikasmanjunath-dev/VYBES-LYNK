import { describe, expect, it } from 'vitest';
import { TOOLS } from '../i18nTools';
import { sortTools, TOOL_LIST } from './registry';

describe('tool registry', () => {
  it('has unique ids, every title in three languages and matching placeholders', () => {
    expect(new Set(TOOL_LIST.map((t) => t.id)).size).toBe(TOOL_LIST.length);
    for (const t of TOOL_LIST) expect([TOOLS[t.title], TOOLS[t.sub]].every(Boolean), t.id).toBe(true);
    const marks = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    for (const [k, v] of Object.entries(TOOLS)) {
      expect(v.length === 3 && v.every((s) => s.trim()), k).toBe(true);
      expect([marks(v[1]), marks(v[2])], k).toEqual([marks(v[0]), marks(v[0])]);
    }
  });
  it('searches translated words and puts pins first in a stable order', () => {
    const first = TOOL_LIST[0]!;
    expect(sortTools([], TOOLS[first.title][1], 'hi')[0]?.id).toBe(first.id);
    const last = TOOL_LIST.at(-1)!.id;
    expect(sortTools([last], '', 'en').map((t) => t.id)).toEqual([last, ...TOOL_LIST.slice(0, -1).map((t) => t.id)]);
  });
});
