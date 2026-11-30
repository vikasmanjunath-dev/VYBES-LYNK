import { useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { friendlyMessage } from '../lib/errors';

/** Log out from a button: a failure (offline, server error) is shown instead of being lost. */
export function useSignOut(): () => void {
  const { signOut } = useAuth();
  const { toast } = useToast();
  return useCallback(() => { void signOut().catch((e) => toast({ title: friendlyMessage(e), tone: 'error' })); }, [signOut, toast]);
}
