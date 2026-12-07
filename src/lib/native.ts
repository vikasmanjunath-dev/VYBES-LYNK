import { Capacitor } from '@capacitor/core';

/** True inside the Android / iOS app (Capacitor shell), false in a normal browser. */
export const isNative = Capacitor.isNativePlatform();
export const NATIVE_SCHEME = 'com.vybeslynk.app';
/** Where the system browser sends the person back after Google sign-in. Must be in Supabase > Auth > Redirect URLs. */
export const AUTH_CALLBACK = `${NATIVE_SCHEME}://auth-callback`;

/** Address used in e-mail links and redirects: the live website inside the app (the app's own origin is not reachable from a mail app). */
export function appOrigin(): string {
  if (!isNative) return window.location.origin;
  return (import.meta.env.VITE_PUBLIC_URL || 'https://vybes-lynk.vercel.app').replace(/\/$/, '');
}

/** Pulls the tokens or code out of a deep link like com.vybeslynk.app://auth-callback#access_token=...&refresh_token=... */
export function authParams(url: string): { code?: string; access_token?: string; refresh_token?: string; error?: string } {
  const i = url.search(/[?#]/);
  const p = new URLSearchParams(i < 0 ? '' : url.slice(i + 1).replace('#', '&'));
  return {
    code: p.get('code') ?? undefined, access_token: p.get('access_token') ?? undefined,
    refresh_token: p.get('refresh_token') ?? undefined, error: p.get('error_description') ?? p.get('error') ?? undefined,
  };
}
