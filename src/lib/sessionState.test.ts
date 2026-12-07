import { beforeEach, describe, expect, it } from 'vitest';
import { clearSession, readSession, writeSession } from './sessionState';

const isStr = (v: unknown): v is string => typeof v === 'string';
beforeEach(() => sessionStorage.clear());

describe('session state', () => {
  it('round-trips, drops empty values and rejects wrong types', () => {
    writeSession('a', 'hello', (v) => v === '');
    expect(readSession('a', '', isStr)).toBe('hello');
    writeSession('a', '', (v) => v === '');
    expect(sessionStorage.getItem('vl-ss:a')).toBeNull();
    sessionStorage.setItem('vl-ss:b', '42');
    expect(readSession('b', 'fb', isStr)).toBe('fb');
    sessionStorage.setItem('vl-ss:c', '{bad');
    expect(readSession('c', 'fb', isStr)).toBe('fb');
  });
  it('clearSession removes only its own keys', () => {
    writeSession('x', 'v', () => false);
    sessionStorage.setItem('other', '1');
    clearSession();
    expect(sessionStorage.getItem('vl-ss:x')).toBeNull();
    expect(sessionStorage.getItem('other')).toBe('1');
  });
});
