import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useVerifiedOnly } from './useVerifiedOnly';

const levels = vi.hoisted(() => new Map<string, string>());
vi.mock('../lib/verifyCache', () => ({ cachedLevel: (id: string) => levels.get(id), lookupLevel: async (id: string) => { levels.set(id, id === 'v' ? 'id_card' : 'none'); } }));

describe('useVerifiedOnly', () => {
  const items = [{ id: 'v' }, { id: 'n' }, { id: 'me' }];
  it('off: everyone', () => { expect(renderHook(() => useVerifiedOnly(items, false)).result.current).toEqual(items); });
  it('on: nobody unknown is shown, then only verified people (and the kept one)', async () => {
    const { result } = renderHook(() => useVerifiedOnly(items, true, 'me'));
    expect(result.current).toEqual([{ id: 'me' }]);
    await waitFor(() => expect(result.current).toEqual([{ id: 'v' }, { id: 'me' }]));
  });
});
