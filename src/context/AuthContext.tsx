import { claimSession, clearSession } from '../lib/sessionState';
import { dropDevicePush, forgetPush } from '../lib/push';
import { clearShared } from '../lib/nativeShare';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from '../lib/api';
import { friendlyMessage } from '../lib/errors';
import { getLang, translate } from '../lib/i18n';
import type { Profile } from '../lib/types';

type Status = 'loading' | 'signedOut' | 'signedIn' | 'recovery';

interface AuthState {
  status: Status;
  userId: string | null;
  profile: Profile | null;
  profileLoading: boolean;
  profileError: string | null;
  /** null while unknown; true for a Google account that has not finished the onboarding form. */
  needsOnboarding: boolean | null;
  finishOnboarding: () => Promise<void>;
  setProfile: (p: Profile) => void;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [userId, setUserId] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [needsOnboarding, setNeedsOnboarding] = useState<boolean | null>(null);

  useEffect(() => {
    let alive = true;
    void api.auth.getUserId().then((id) => {
      if (!alive) return;
      if (id) claimSession(id);
      setUserId(id);
      setStatus((s) => (s === 'loading' ? (id ? 'signedIn' : 'signedOut') : s));
    }).catch(() => alive && setStatus('signedOut'));
    const off = api.auth.onChange((id, ev) => {
      if (id) claimSession(id); // before any page reads its drafts
      setUserId(id);
      // in the same render as the new id: what belonged to the previous account must not be read as theirs
      setProfile((p) => (p && p.id !== id ? null : p));
      if (ev === 'SIGNED_OUT') { void dropDevicePush(); void clearShared(); } // also when the session expired
      if (ev === 'PASSWORD_RECOVERY') setStatus('recovery');
      else setStatus((s) => (s === 'recovery' && id ? s : id ? 'signedIn' : 'signedOut'));
    });
    return () => { alive = false; off(); };
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!userId) { setProfile(null); return; }
    setProfileLoading(true);
    try {
      const p = await api.profiles.getMine();
      setProfile(p);
      setProfileError(p ? null : translate(getLang(), 'loc.noProfile'));
    } catch (e) {
      setProfileError(friendlyMessage(e));
    } finally {
      setProfileLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (userId) void refreshProfile(); else setProfile(null);
  }, [userId, refreshProfile]);

  useEffect(() => {
    if (!userId) { setNeedsOnboarding(null); return; }
    let alive = true;
    setNeedsOnboarding(null);
    api.auth.needsOnboarding().then((v) => alive && setNeedsOnboarding(v)).catch(() => alive && setNeedsOnboarding(false));
    return () => { alive = false; };
  }, [userId]);

  const finishOnboarding = useCallback(async () => {
    setNeedsOnboarding(false);
    await refreshProfile();
  }, [refreshProfile]);

  const signOut = useCallback(async () => {
    await forgetPush(); // while still signed in: the database only lets the owner remove a token
    await api.auth.signOut();
    clearSession();
    setProfile(null);
  }, []);

  const value = useMemo<AuthState>(
    () => ({ status, userId, profile, profileLoading, profileError, needsOnboarding, finishOnboarding, setProfile, refreshProfile, signOut }),
    [status, userId, profile, profileLoading, profileError, needsOnboarding, finishOnboarding, refreshProfile, signOut],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth must be used inside <AuthProvider>');
  return c;
}
