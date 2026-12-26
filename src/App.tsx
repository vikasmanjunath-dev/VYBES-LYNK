import type { Key } from './lib/i18n';
import { setRouteTitle, usePageTitle } from './lib/docTitle';
import { useT } from './hooks/useT';
import { lazy, Suspense, useEffect, type ReactNode } from 'react';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { returnPath } from './lib/returnTo';
import { AppShell } from './components/layout/AppShell';
import { Spinner } from './components/ui/Feedback';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { useTheme } from './lib/theme';
import DashboardPage from './pages/DashboardPage';
import FindPage from './pages/FindPage';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';

// Leaflet is the heaviest dependency, so the map is loaded on demand.
const AdminPage = lazy(() => import('./pages/AdminPage'));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'));
const OnboardingPage = lazy(() => import('./pages/OnboardingPage'));
const PrivacyPage = lazy(() => import('./pages/LegalPage').then((m) => ({ default: m.PrivacyPage })));
const TermsPage = lazy(() => import('./pages/LegalPage').then((m) => ({ default: m.TermsPage })));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const PersonPage = lazy(() => import('./pages/PersonPage'));
const ChatPage = lazy(() => import('./pages/ChatPage'));
const MapPage = lazy(() => import('./pages/MapPage'));
const SearchPage = lazy(() => import('./pages/SearchPage'));
const ActivityPage = lazy(() => import('./pages/ActivityPage'));
const CirclesPage = lazy(() => import('./pages/CirclesPage'));
const CirclePage = lazy(() => import('./pages/CirclePage'));
const JoinPage = lazy(() => import('./pages/JoinPage'));
const TeamupsPage = lazy(() => import('./pages/TeamupsPage'));
const TeamupPage = lazy(() => import('./pages/TeamupPage'));
const EventsPage = lazy(() => import('./pages/EventsPage'));
const BoardsPage = lazy(() => import('./pages/BoardsPage'));
const FeedPage = lazy(() => import('./pages/FeedPage'));
const StudyPage = lazy(() => import('./pages/StudyPage'));
const EventPage = lazy(() => import('./pages/EventPage'));
const InboxPage = lazy(() => import('./pages/InboxPage'));
const CalendarPage = lazy(() => import('./pages/CalendarPage'));
const SafetyPage = lazy(() => import('./pages/SafetyPage'));
const DesignPage = lazy(() => import('./pages/DesignPage'));

const ROUTE_TITLES: Record<string, Key> = {
  login: 'au.login', signup: 'su.signup', 'forgot-password': 'au.forgot', 'reset-password': 'au.newPw', join: 'st.join',
  onboarding: 'su.finish', map: 'nav.map', chat: 'title.chat', terms: 'title.terms', privacy: 'pr.privacyP', safety: 'title.safety',
};

/** Tab title for the current address; a page that uses <Page> overrides it with its own heading. */
function RouteTitle() {
  const { pathname } = useLocation();
  const { t } = useT();
  const key = ROUTE_TITLES[pathname.split('/')[1] ?? ''];
  const name = key ? t(key) : '';
  useEffect(() => setRouteTitle(name), [name]);
  return null;
}

function NotFound() {
  const { t } = useT();
  usePageTitle(t('nf.title'));
  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <div className="card flex flex-col items-center gap-2 px-6 py-10 text-center">
        <h1 className="text-title2">{t('nf.title')}</h1>
        <p className="max-w-xs text-subhead text-muted">{t('nf.body')}</p>
        <Link to="/dashboard" className="hit44 mt-2 inline-flex min-h-11 items-center font-semibold text-accent">{t('nf.home')}</Link>
      </div>
    </main>
  );
}

/** Set once someone has been signed in: after a log-out the next person starts at the dashboard, not on the last one's page. */
let hadSession = false;

function Gate({ children, need, onboarding = false }: { children: ReactNode; need: 'in' | 'out'; onboarding?: boolean }) {
  const { status, needsOnboarding } = useAuth();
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
  return <>{children}</>;
}

export default function App() {
  useTheme(); // applies the saved theme and follows the system one
  return (
    <ToastProvider>
      <AuthProvider>
        <RouteTitle />
        <Routes>
          <Route path="/login" element={<Gate need="out"><LoginPage /></Gate>} />
          <Route path="/signup" element={<Gate need="out"><SignupPage /></Gate>} />
          <Route path="/forgot-password" element={<Gate need="out"><Suspense fallback={<Spinner />}><ForgotPasswordPage /></Suspense></Gate>} />
          <Route path="/design" element={<Suspense fallback={<Spinner />}><DesignPage /></Suspense>} />
          <Route path="/join" element={<Suspense fallback={<Spinner />}><JoinPage /></Suspense>} />
          <Route path="/terms" element={<Suspense fallback={<Spinner />}><TermsPage /></Suspense>} />
          <Route path="/privacy" element={<Suspense fallback={<Spinner />}><PrivacyPage /></Suspense>} />
          <Route path="/safety" element={<Suspense fallback={<Spinner />}><SafetyPage /></Suspense>} />
          <Route path="/reset-password" element={<Suspense fallback={<Spinner />}><ResetPasswordPage /></Suspense>} />
          <Route path="/onboarding" element={<Gate need="in" onboarding><Suspense fallback={<Spinner />}><OnboardingPage /></Suspense></Gate>} />
          <Route element={<Gate need="in"><AppShell /></Gate>}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/calendar" element={<Suspense fallback={<Spinner />}><CalendarPage /></Suspense>} />
            <Route path="/inbox" element={<Suspense fallback={<Spinner />}><InboxPage /></Suspense>} />
            <Route path="/find" element={<FindPage />} />
            <Route path="/activity" element={<Suspense fallback={<Spinner />}><ActivityPage /></Suspense>} />
            <Route path="/search" element={<Suspense fallback={<Spinner />}><SearchPage /></Suspense>} />
<Route path="/circles" element={<Suspense fallback={<Spinner />}><CirclesPage /></Suspense>} />
            <Route path="/circles/:id" element={<Suspense fallback={<Spinner />}><CirclePage /></Suspense>} />
            <Route path="/teamups" element={<Suspense fallback={<Spinner />}><TeamupsPage /></Suspense>} />
 <Route path="/boards" element={<Suspense fallback={<Spinner />}><BoardsPage /></Suspense>} />
            <Route path="/study" element={<Suspense fallback={<Spinner />}><StudyPage /></Suspense>} />
            <Route path="/feed" element={<Suspense fallback={<Spinner />}><FeedPage /></Suspense>} />
            <Route path="/events" element={<Suspense fallback={<Spinner />}><EventsPage /></Suspense>} />
            <Route path="/events/:id" element={<Suspense fallback={<Spinner />}><EventPage /></Suspense>} />
            <Route path="/teamups/:id" element={<Suspense fallback={<Spinner />}><TeamupPage /></Suspense>} />
            <Route path="/map" element={<Suspense fallback={<Spinner />}><MapPage /></Suspense>} />
            <Route path="/profile" element={<Suspense fallback={<Spinner />}><ProfilePage /></Suspense>} />
            <Route path="/u/:id" element={<Suspense fallback={<Spinner />}><PersonPage /></Suspense>} />
            <Route path="/chat/:id" element={<Suspense fallback={<Spinner />}><ChatPage /></Suspense>} />
            <Route path="/admin" element={<Suspense fallback={<Spinner />}><AdminPage /></Suspense>} />
          </Route>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </AuthProvider>
    </ToastProvider>
  );
}
