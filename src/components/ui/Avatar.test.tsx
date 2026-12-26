import { describe, expect, it } from 'vitest';
import { initials } from './Avatar';

describe('initials', () => {
  it('takes first and last name', () => { expect(initials('  aarav kumar joshi ')).toBe('AJ'); expect(initials('Diya')).toBe('D'); expect(initials('   ')).toBe('?'); });
  it('never cuts an emoji or an Indian letter in half', () => {
    expect(initials('\u{1F525}Rahul Patel')).toBe('\u{1F525}P');
    expect(initials('ಕಿರಣ್ ರಾವ್')).toBe('ಕಿರಾ');
    expect(initials('प्रिया')).not.toBe('');
  });
});
