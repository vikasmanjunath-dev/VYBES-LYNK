import { beforeEach, describe, expect, it } from 'vitest';
import { claimSession, writeSession } from './sessionState';

const draft = () => sessionStorage.getItem('vl-ss:draft:feedback');
const write = () => writeSession('draft:feedback', 'mine', (v) => v === '');

describe('claimSession', () => {
  beforeEach(() => sessionStorage.clear());
  it('keeps drafts for the same person (reload, token refresh)', () => {
    claimSession('a'); write(); claimSession('a');
    expect(draft()).toBe('"mine"');
  });
  it('drops drafts when someone else signs in without a sign-out in between', () => {
    claimSession('a'); write(); claimSession('b');
    expect(draft()).toBeNull();
  });
});
