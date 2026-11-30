import { beforeAll, describe, expect, it } from 'vitest';
import { validateBoardForm } from './boards';
import { validateEventForm } from './events';
import { loadDict } from './i18n';
import { validateTeamupDraft } from './teamups';
import { validationText } from './validationText';

beforeAll(async () => { await loadDict('kn'); });

describe('validationText', () => {
  it('translates what the validators actually say, keeping the numbers', () => {
    const messages = [
      ...Object.values(validateTeamupDraft({ title: 'a', details: 'x'.repeat(999), subject: 'x'.repeat(99), slots: 0 })),
      ...Object.values(validateEventForm({ title: 'a', venue: 'x'.repeat(999), description: 'x'.repeat(999), starts: '', ends: '', capacity: '1' })),
      ...Object.values(validateBoardForm({ kind: 'mentor_offer', title: 'a', details: '', place: '', subject: '', when: '', days: '0' }, 1)),
    ] as string[];
    expect(messages.length).toBeGreaterThan(8);
    for (const m of messages) {
      const kn = validationText(m, 'kn');
      expect(kn, m).toMatch(/[\u0C80-\u0CFF]/);
      expect(kn).not.toContain('{');
    }
    expect(validationText('Use 4-80 characters.', 'kn')).toContain('4-80');
  });
  it('leaves English and unknown text alone', () => {
    expect(validationText('Use 4-80 characters.', 'en')).toBe('Use 4-80 characters.');
    expect(validationText('Something else', 'kn')).toBe('Something else');
  });
});
