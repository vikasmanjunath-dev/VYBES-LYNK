import { lazy, Suspense, type ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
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

function Gate({ children, need, onboarding = false }: { children: ReactNode; need: 'in' | 'out'; onboarding?: boolean }) {
  const { status, needsOnboarding } = useAuth();
  if (status === 'loading') return <div className="grid h-dvh place-items-center"><Spinner label="Loading" /></div>;
  // a password-recovery session is a real signed-in session (the user may continue into the app after resetting)
  const signedIn = status === 'signedIn' || status === 'recovery';
  if (need === 'in' && !signedIn) return <Navigate to="/login" replace />;
  if (need === 'out' && signedIn) return <Navigate to="/dashboard" replace />;
  if (need === 'in' && signedIn && status !== 'recovery') {
    // a Google account must finish the onboarding form before it can use the app
    if (needsOnboarding === null) return <div className="grid h-dvh place-items-center"><Spinner label="Loading" /></div>;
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
        <Routes>
          <Route path="/login" element={<Gate need="out"><LoginPage /></Gate>} />
          <Route path="/signup" element={<Gate need="out"><SignupPage /></Gate>} />
          <Route path="/forgot-password" element={<Gate need="out"><Suspense fallback={<Spinner label="Loading" />}><ForgotPasswordPage /></Suspense></Gate>} />
          <Route path="/design" element={<Suspense fallback={<Spinner label="Loading" />}><DesignPage /></Suspense>} />
          <Route path="/join" element={<Suspense fallback={<Spinner label="Loading" />}><JoinPage /></Suspense>} />
          <Route path="/terms" element={<Suspense fallback={<Spinner label="Loading" />}><TermsPage /></Suspense>} />
          <Route path="/privacy" element={<Suspense fallback={<Spinner label="Loading" />}><PrivacyPage /></Suspense>} />
          <Route path="/safety" element={<Suspense fallback={<Spinner label="Loading" />}><SafetyPage /></Suspense>} />
          <Route path="/reset-password" element={<Suspense fallback={<Spinner label="Loading" />}><ResetPasswordPage /></Suspense>} />
          <Route path="/onboarding" element={<Gate need="in" onboarding><Suspense fallback={<Spinner label="Loading" />}><OnboardingPage /></Suspense></Gate>} />
          <Route element={<Gate need="in"><AppShell /></Gate>}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/calendar" element={<Suspense fallback={<Spinner label="Loading" />}><CalendarPage /></Suspense>} />
            <Route path="/inbox" element={<Suspense fallback={<Spinner label="Loading" />}><InboxPage /></Suspense>} />
            <Route path="/find" element={<FindPage />} />
            <Route path="/activity" element={<Suspense fallback={<Spinner label="Loading" />}><ActivityPage /></Suspense>} />
            <Route path="/search" element={<Suspense fallback={<Spinner label="Loading" />}><SearchPage /></Suspense>} />
<Route path="/circles" element={<Suspense fallback={<Spinner label="Loading circles" />}><CirclesPage /></Suspense>} />
            <Route path="/circles/:id" element={<Suspense fallback={<Spinner label="Loading circle" />}><CirclePage /></Suspense>} />
            <Route path="/teamups" element={<Suspense fallback={<Spinner label="Loading team-ups" />}><TeamupsPage /></Suspense>} />
 <Route path="/boards" element={<Suspense fallback={<Spinner label="Loading boards" />}><BoardsPage /></Suspense>} />
            <Route path="/study" element={<Suspense fallback={<Spinner label="Loading study" />}><StudyPage /></Suspense>} />
            <Route path="/feed" element={<Suspense fallback={<Spinner label="Loading feed" />}><FeedPage /></Suspense>} />
            <Route path="/events" element={<Suspense fallback={<Spinner label="Loading events" />}><EventsPage /></Suspense>} />
            <Route path="/events/:id" element={<Suspense fallback={<Spinner label="Loading event" />}><EventPage /></Suspense>} />
            <Route path="/teamups/:id" element={<Suspense fallback={<Spinner label="Loading post" />}><TeamupPage /></Suspense>} />
            <Route path="/map" element={<Suspense fallback={<Spinner label="Loading map" />}><MapPage /></Suspense>} />
            <Route path="/profile" element={<Suspense fallback={<Spinner label="Loading" />}><ProfilePage /></Suspense>} />
            <Route path="/u/:id" element={<Suspense fallback={<Spinner label="Loading" />}><PersonPage /></Suspense>} />
            <Route path="/chat/:id" element={<Suspense fallback={<Spinner label="Loading" />}><ChatPage /></Suspense>} />
            <Route path="/admin" element={<Suspense fallback={<Spinner label="Loading" />}><AdminPage /></Suspense>} />
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </AuthProvider>
    </ToastProvider>
  );
}
