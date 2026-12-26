import { describe, expect, it } from 'vitest';
import { checkSchema } from './schema-check.mjs';

const answer = (status, body) => async () => ({ status, ok: status < 300, json: async () => body });

describe('schema check before deploy', () => {
  it.each([
    [answer(404, { code: 'PGRST202' }), 'missing'],
    [answer(401, { code: '42501' }), 'present'],
    [answer(200, false), 'present'],
    [answer(500, {}), 'unknown'],
    [async () => { throw new Error('offline'); }, 'unknown'],
  ])('reads the answer (%#)', async (fetcher, expected) => {
    expect(await checkSchema('https://example.invalid', 'k', fetcher)).toBe(expected);
  });
});
