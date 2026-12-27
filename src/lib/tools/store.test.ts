import { beforeEach, describe, expect, it } from 'vitest';
import { eraseTools, exportTools, importTools, loadTool, saveTool, toolKey } from './store';

beforeEach(() => localStorage.clear());

describe('tool store', () => {
  it('is per user and survives bad data', () => {
    saveTool('a', 'todo', [1]);
    expect(loadTool('a', 'todo', [])).toEqual([1]);
    expect(loadTool('b', 'todo', [])).toEqual([]);
    localStorage.setItem(toolKey('a', 'todo'), '{oops');
    expect(loadTool('a', 'todo', [])).toEqual([]);
    localStorage.setItem(toolKey('a', 'todo'), '{}');
    expect(loadTool('a', 'todo', [])).toEqual([]);
  });
  it('exports, imports all-or-nothing and erases only its own keys', () => {
    saveTool('a', 'todo', [1]); saveTool('b', 'todo', [2]); localStorage.setItem('vl-lang', 'kn');
    const file = exportTools('a');
    expect(JSON.parse(file)).toEqual({ app: 'vybes-lynk', v: 1, data: { todo: [1] } });
    expect(eraseTools('a')).toBe(1);
    expect(importTools('a', file)).toBe(1);
    expect(loadTool('a', 'todo', [])).toEqual([1]);
    for (const bad of ['x', '{}', '{"app":"vybes-lynk","v":1,"data":{"ok":1,"Bad Name":2}}', ' '.repeat(1_100_000)])
      expect(() => importTools('a', bad)).toThrow('bad_file');
    expect(loadTool('a', 'ok', 0)).toBe(0);
    expect([loadTool('b', 'todo', []), localStorage.getItem('vl-lang')]).toEqual([[2], 'kn']);
  });
});
