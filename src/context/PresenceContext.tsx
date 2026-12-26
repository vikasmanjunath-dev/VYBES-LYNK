import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ACTIVE_WINDOW_MS, HEARTBEAT_MS } from '../config/campus';
import { api } from '../lib/api';
import { friendlyMessage } from '../lib/errors';
import { getLang, translate } from '../lib/i18n';

export type PresenceStatus = 'off' | 'starting' | 'live' | 'outside' | 'denied' | 'error';

interface PresenceState {
  status: PresenceStatus;
  live: boolean;
  ghost: boolean;
  consented: boolean;
  /** When going live ends on its own (ms), or null. */
  liveUntil: number | null;
  ready: boolean;
  error: string | null;
  /** My latest device position (kept only in memory on this device). */
  myPos: { lat: number; lng: number } | null;
  acceptConsent: () => Promise<void>;
  /** `minutes` = auto-stop after that long; null/omitted = until I stop. */
  goLive: (minutes?: number | null) => Promise<void>;
  /** Change the timer while live (restarts from now). */
  setTimer: (minutes: number | null) => Promise<void>;
  stop: () => Promise<void>;
  setGhost: (on: boolean) => Promise<void>;
}

const Ctx = createContext<PresenceState | null>(null);

/**
 * Lives for the whole signed-in session so heartbeats keep flowing while you browse other tabs.
 * Location is read ONLY while "Go live" is on (default: off).
 */
export function PresenceProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<PresenceStatus>('off');
  const [ghost, setGhostState] = useState(false);
  const [consented, setConsented] = useState(false);
  const [ready, setReady] = useState(false);
  const [liveUntil, setLiveUntil] = useState<number | null>(null);
  const expiry = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [myPos, setMyPos] = useState<{ lat: number; lng: number } | null>(null);

  const watchId = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const pos = useRef<{ lat: number; lng: number } | null>(null);
  const tracking = useRef(false);
  const consentedRef = useRef(false); // read by goLive so it never uses a stale value right after consent

  const beat = useCallback(async () => {
    const p = pos.current;
    if (!p || !tracking.current) return;
    try {
      const r = await api.presence.heartbeat(p.lat, p.lng);
      if (tracking.current) { setStatus(r === 'ok' ? 'live' : 'outside'); setError(null); }
    } catch (e) {
      setError(friendlyMessage(e));
    }
  }, []);

  const stopTracking = useCallback(() => {
    tracking.current = false;
    if (watchId.current != null) navigator.geolocation.clearWatch(watchId.current);
    if (timer.current) clearInterval(timer.current);
    watchId.current = null;
    timer.current = null;
    if (expiry.current) clearTimeout(expiry.current);
    expiry.current = null;
  }, []);

  /** Arms the local auto-stop. The server also switches live off past the end time, so this is just for a prompt, accurate UI. */
  const armExpiry = useCallback((until: number | null) => {
    if (expiry.current) clearTimeout(expiry.current);
    expiry.current = null;
    setLiveUntil(until);
    if (until == null) return;
    expiry.current = setTimeout(() => {
      stopTracking();
      setStatus('off');
      setLiveUntil(null);
      void api.presence.stop().catch(() => undefined);
    }, Math.max(0, until - Date.now()));
  }, [stopTracking]);

  const startTracking = useCallback(() => {
    if (tracking.current) return;
    if (!('geolocation' in navigator)) {
      setStatus('error');
      setError(translate(getLang(), 'loc.none'));
      return;
    }
    tracking.current = true;
    setStatus('starting');
    setError(null);
    watchId.current = navigator.geolocation.watchPosition(
      (p) => {
        const first = pos.current === null;
        pos.current = { lat: p.coords.latitude, lng: p.coords.longitude };
        setMyPos(pos.current);
        if (first) void beat();
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          stopTracking();
          setStatus('denied');
          setLiveUntil(null);
          setError(translate(getLang(), 'loc.denied'));
          void api.presence.stop().catch(() => undefined);
        } else {
          setError(translate(getLang(), 'loc.trouble'));
        }
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 },
    );
    timer.current = setInterval(() => void beat(), HEARTBEAT_MS);
    // going live again in the same session: I already have a position, so show up now instead of at the next heartbeat
    if (pos.current) void beat();
  }, [beat, stopTracking]);

  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  // Load saved state; resume if I was live moments ago (e.g. page reload)
  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const [mine, priv] = await Promise.all([api.presence.getMine(), api.profiles.getPrivate()]);
        if (!alive) return;
        setGhostState(mine.ghost);
        setConsented(!!priv.location_consent_at);
        consentedRef.current = !!priv.location_consent_at;
        const fresh = mine.last_seen && Date.now() - new Date(mine.last_seen).getTime() < ACTIVE_WINDOW_MS;
        const until = mine.live_until ? new Date(mine.live_until).getTime() : null;
        if (mine.is_live && fresh && priv.location_consent_at && (until == null || until > Date.now())) { startTracking(); armExpiry(until); }
      } catch (e) {
        if (alive) setError(friendlyMessage(e));
      } finally {
        if (alive) setReady(true);
      }
    })();
    return () => { alive = false; stopTracking(); };
  }, [startTracking, stopTracking, armExpiry]);

  const acceptConsent = useCallback(async () => {
    await api.presence.recordConsent();
    consentedRef.current = true;
    setConsented(true);
  }, []);

  const goLive = useCallback(async (minutes: number | null = null) => {
    if (!consentedRef.current) throw new Error('consent_required');
    // the end time is set BEFORE the first heartbeat, so a stale one can never switch the new session off
    const until = await api.presence.setTimer(minutes);
    if (!mounted.current) return;   // signed out while the request was slow: nothing would ever stop the watch
    startTracking();
    armExpiry(until ? new Date(until).getTime() : null);
  }, [startTracking, armExpiry]);

  const setTimer = useCallback(async (minutes: number | null) => {
    const until = await api.presence.setTimer(minutes);
    armExpiry(until ? new Date(until).getTime() : null);
  }, [armExpiry]);

  const stop = useCallback(async () => {
    stopTracking();
    setStatus('off');
    setError(null);
    setLiveUntil(null);
    await api.presence.stop();
  }, [stopTracking]);

  const setGhost = useCallback(async (on: boolean) => {
    await api.presence.setGhost(on);
    setGhostState(on);
  }, []);

  const value = useMemo<PresenceState>(() => ({
    status, live: status === 'starting' || status === 'live' || status === 'outside',
    ghost, consented, liveUntil, ready, error, myPos, acceptConsent, goLive, setTimer, stop, setGhost,
  }), [status, ghost, consented, liveUntil, ready, error, myPos, acceptConsent, goLive, setTimer, stop, setGhost]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePresence(): PresenceState {
  const c = useContext(Ctx);
  if (!c) throw new Error('usePresence must be used inside <PresenceProvider>');
  return c;
}
