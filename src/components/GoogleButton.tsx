import { useState } from 'react';
import { Button } from './ui/Button';
import { api, isDemo } from '../lib/api';
import { friendlyMessage } from '../lib/errors';

/** "Continue with Google" (hidden in demo mode, where there is no auth server). */
export function GoogleButton({ label = 'Continue with Google', onError }: { label?: string; onError: (m: string) => void }) {
  const [busy, setBusy] = useState(false);
  if (isDemo) return null;
  async function go() {
    setBusy(true);
    try { await api.auth.signInWithGoogle(); } catch (e) { onError(friendlyMessage(e)); setBusy(false); }
  }
  return (
    <div className="mb-4">
      <Button type="button" variant="secondary" size="lg" full loading={busy} onClick={go}
        icon={<svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden><path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.4-1.7 4.1-5.5 4.1a6.2 6.2 0 0 1 0-12.4c2 0 3.3.9 4.1 1.6l2.8-2.7C17.1 3.3 14.8 2.3 12 2.3a9.7 9.7 0 1 0 0 19.4c5.6 0 9.3-3.9 9.3-9.5 0-.6-.1-1.1-.2-1.6H12z"/></svg>}>
        {label}
      </Button>
      <p className="my-3 text-center text-xs text-muted">or</p>
    </div>
  );
}
