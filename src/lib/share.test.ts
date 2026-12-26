import { afterEach, describe, expect, it, vi } from 'vitest';
import { shareOrCopy } from './share';

const nav = (share?: () => Promise<void>, writeText = vi.fn(async () => {})) => {
  vi.stubGlobal('navigator', { share, clipboard: { writeText } });
  return writeText;
};
const fail = (name: string) => async () => { throw Object.assign(new Error(name), { name }); };
afterEach(() => vi.unstubAllGlobals());

describe('shareOrCopy', () => {
  it('uses the share sheet when it works', async () => {
    const copy = nav(async () => {});
    expect(await shareOrCopy({ url: 'u' }, 'u')).toBe('shared');
    expect(copy).not.toHaveBeenCalled();
  });
  it('does not copy when the user closes the sheet', async () => {
    const copy = nav(fail('AbortError'));
    expect(await shareOrCopy({ url: 'u' }, 'u')).toBe('cancelled');
    expect(copy).not.toHaveBeenCalled();
  });
  it('copies when sharing is refused or missing', async () => {
    const copy = nav(fail('NotAllowedError'));
    expect(await shareOrCopy({ url: 'u' }, 'u')).toBe('copied');
    expect(copy).toHaveBeenCalledWith('u');
    nav();
    expect(await shareOrCopy({ url: 'u' }, 'u')).toBe('copied');
  });
  it('reports failure when neither works', async () => {
    nav(undefined, vi.fn(fail('NotAllowedError')));
    expect(await shareOrCopy({ url: 'u' }, 'u')).toBe('failed');
  });
});
