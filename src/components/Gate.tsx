import { Fragment, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { returnPath } from '../lib/returnTo';
import { Spinner } from './ui/Feedback';

/** Set once someone has been signed in: after a log-out the next person starts at the dashboard, not on the last one's page. */
let hadSession = false;

export function Gate({ children, need, onboarding = false }: { children: ReactNode; need: 'in' | 'out'; onboarding?: boolean }) {
  const { status, needsOnboarding, userId } = useAuth();
  const loc = useLocation();
  if (status === 'loading') return <div className="grid h-dvh place-items-center"><Spinner /></div>;
  // a password-recovery session is a real signed-in session (the user may continue into the app after resetting)
  const signedIn = status === 'signedIn' || status === 'recovery';
  if (signedIn) hadSession = true;
  if (need === 'in' && !signedIn) return <Navigate to="/login" replace state={hadSession ? null : { from: loc.pathname + loc.search }} />;
  if (need === 'out' && signedIn) return <Navigate to={returnPath(loc.state)} replace />;
  if (need === 'in' && signedIn && status !== 'recovery') {
    // a Google account must finish the onboarding form before it can use the app
    if (needsOnboarding === null) return <div className="grid h-dvh place-items-center"><Spinner /></div>;
    if (needsOnboarding && !onboarding) return <Navigate to="/onboarding" replace />;
    if (!needsOnboarding && onboarding) return <Navigate to="/dashboard" replace />;
  }
  // another account signed in (from a second tab): rebuild the screen so nothing of the last one stays on it
  return <Fragment key={need === 'in' ? userId : 'out'}>{children}</Fragment>;
}
