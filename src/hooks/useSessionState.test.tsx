import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { isString, useSessionState } from './useSessionState';

beforeEach(() => sessionStorage.clear());
const use = (key: string) => useSessionState(key, '', isString, (v) => v === '');

describe('useSessionState', () => {
  it('remembers a draft per key, restores it on remount and forgets it once emptied', () => {
    const a = renderHook(() => use('draft:chat:1'));
    act(() => a.result.current[1]('half written'));
    a.unmount();
    const b = renderHook(() => use('draft:chat:1'));
    expect(b.result.current[0]).toBe('half written');
    const other = renderHook(() => use('draft:chat:2'));
    expect(other.result.current[0]).toBe('');
    act(() => b.result.current[1](''));
    expect(sessionStorage.getItem('vl-ss:draft:chat:1')).toBeNull();
  });
  it('switches to the new key when it changes and supports updater functions', () => {
    sessionStorage.setItem('vl-ss:k2', JSON.stringify('two'));
    const { result, rerender } = renderHook(({ k }) => use(k), { initialProps: { k: 'k1' } });
    act(() => result.current[1]((p) => p + 'one'));
    expect(sessionStorage.getItem('vl-ss:k1')).toBe('"one"');
    rerender({ k: 'k2' });
    expect(result.current[0]).toBe('two');
  });
});
