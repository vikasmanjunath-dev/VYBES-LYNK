import { deviceLocale } from '../../lib/badgeText';
import { DeleteAccount, ExportData } from '../AccountData';
import { setWaiting } from '../../lib/docTitle';
import { useSignOut } from '../../hooks/useSignOut';
import { useToast } from '../../context/ToastContext';
import { friendlyMessage } from '../../lib/errors';
import { restoreScroll, saveScroll } from '../../lib/scrollMemory';
import { isSearchShortcut } from '../../lib/shortcuts';
import { rememberPath } from '../../lib/route';
import { AppealForm } from '../AppealForm';
import { registerPush } from '../../lib/push';
import clsx from 'clsx';
import { LayoutDashboard, MapPin, Moon, Orbit, Search, Sun, User } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useState, useRef } from 'react';
import { WifiOff } from 'lucide-react';
import { NavLink, Outlet, useLocation, useNavigationType, useNavigate } from 'react-router-dom';
import { EASE_OUT_EXPO, EASE_STANDARD, m, Roll, SPRING_SNAPPY } from '../../lib/motion';
import { api } from '../../lib/api';
import type { AccountStatus } from '../../lib/types';
import { PresenceProvider } from '../../context/PresenceContext';
import { SocialProvider, useSocial } from '../../context/SocialContext';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../lib/theme';
import { Button } from '../ui/Button';
import { useT } from '../../hooks/useT';
import { useOnline } from '../../hooks/useOnline';
import { Spinner } from '../ui/Feedback';
import { Logo } from './Logo';

const TABS = [
  { to: '/dashboard', label: 'nav.dashboard', icon: LayoutDashboard },
  { to: '/find', label: 'nav.find', icon: Search },
  { to: '/circles', label: 'nav.circles', icon: Orbit },
  { to: '/map', label: 'nav.map', icon: MapPin },
  { to: '/profile', label: 'nav.profile', icon: User },
] as const;

function Nav() {
  const { t } = useT();
  const { incoming, unread } = useSocial();
  const { set, isDark } = useTheme();
  const count = incoming.length;
  const waiting = count + Object.values(unread).reduce((a, b) => a + b, 0);
  useEffect(() => { setWaiting(waiting); return () => setWaiting(0); }, [waiting]);
  const { pathname } = useLocation();
  // tapping the tab you are already on goes back to the top, as phone apps do
  const toTop = (to: string) => { if (pathname === to) document.getElementById('main')?.scrollTo({ top: 0, behavior: document.documentElement.classList.contains('reduce-motion') || window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
  // Team-ups, events and boards live under the Circles tab ("groups")
  const on = (to: string, active: boolean) => active || (to === '/circles' && (pathname.startsWith('/teamups') || pathname.startsWith('/events') || pathname.startsWith('/boards') || pathname.startsWith('/feed') || pathname.startsWith('/study')));
  return (
    <>
      {/* desktop sidebar (macOS style: translucent, tinted selection) */}
      <aside className="glass hidden w-64 shrink-0 flex-col border-r-[0.5px] border-line p-3 md:flex">
        <div className="mb-5 px-3 pt-3"><Logo /></div>
        <nav aria-label={t('as.main')} className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto">
          {TABS.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} onClick={() => toTop(to)} className={({ isActive }) => clsx(
              'relative flex min-h-11 shrink-0 items-center gap-3 rounded-[10px] px-3 py-2 text-[0.9375rem] font-medium transition-colors',
              on(to, isActive) ? 'bg-accent/12 text-accent' : 'text-ink/80 hover:bg-[rgb(var(--fill)/0.12)]')}>
              <Icon className="h-5 w-5" strokeWidth={1.9} aria-hidden /> {t(label)}
              {to === '/dashboard' && count > 0 && (
                <span aria-label={(count === 1 ? t('ui.pending1') : t('ui.pendingN')).replace('{n}', String(count))} className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-[rgb(var(--badge))] px-1.5 text-[0.75rem] font-bold text-white">{count}</span>
              )}
            </NavLink>
          ))}
        </nav>
        <Button variant="ghost" onClick={() => set(isDark ? 'light' : 'dark')} icon={isDark ? <Sun className="h-4 w-4" aria-hidden /> : <Moon className="h-4 w-4" aria-hidden />} aria-label={t(isDark ? 'th.toLight' : 'th.toDark')}>
          {t(isDark ? 'as.light' : 'as.dark')}
        </Button>
      </aside>

      {/* iOS tab bar: translucent, hairline top, 49 pt */}
      <nav aria-label={t('as.main')} className="glass safe-bottom fixed inset-x-0 bottom-0 z-[1500] border-t-[0.5px] border-line md:hidden">
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {TABS.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <NavLink to={to} onClick={() => toTop(to)} className={({ isActive }) => clsx('relative flex h-[49px] flex-col items-center justify-center gap-[2px] text-tab transition-colors', on(to, isActive) ? 'text-accent' : 'text-muted')}>
                {({ isActive: active }) => { const isActive = on(to, active); return (
                  <>
                    <span className="relative grid h-7 w-12 place-items-center">
                      {isActive && <m.span layoutId="tab-indicator" transition={SPRING_SNAPPY} className="absolute inset-x-0 inset-y-0 rounded-full bg-accent/12" aria-hidden />}
                      <Icon className="relative h-6 w-6" strokeWidth={isActive ? 2.2 : 1.75} fill={isActive ? 'currentColor' : 'none'} fillOpacity={0.2} aria-hidden />
                      {to === '/dashboard' && count > 0 && (
                        <span aria-label={(count === 1 ? t('ui.pending1') : t('ui.pendingN')).replace('{n}', String(count))} data-testid="request-badge" className="absolute -right-0.5 -top-0.5 grid animate-pop place-items-center rounded-full bg-[rgb(var(--badge))] px-1 text-[0.6875rem] font-bold text-white" style={{ height: 18, minWidth: 18 }}><Roll value={count} /></span>
                      )}
                    </span>
                    {t(label)}
                  </>
                ); }}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}

const TAB_PATHS = new Set(TABS.map((t) => t.to));

/** Tab switches cross-fade (180 ms); pushes slide in 24 px from the right (320 ms); back slides in from the left. */
function RouteTransition() {
  const { pathname, key } = useLocation();
  const nav = useNavigationType();
  const tab = TAB_PATHS.has(pathname as never);
  const x = tab ? 0 : nav === 'POP' ? -24 : 24;
  // Chat and the map fill the screen and scroll inside; every other page grows with its content so the bottom padding is reachable.
  const fill = pathname.startsWith('/chat') || pathname.startsWith('/map');
  // New pages open at the top, Back returns to where you were, and the page title is read out for screen readers.
  const [announce, setAnnounce] = useState('');
  // A layout effect: the old page's listener must be gone before the new, shorter page clamps the scroll and overwrites the saved spot.
  useLayoutEffect(() => {
    const main = document.getElementById('main');
    if (!main) return;
    const cancel = nav === 'POP' ? restoreScroll(main, key) : undefined;
    const onScroll = () => saveScroll(key, main.scrollTop);
    main.addEventListener('scroll', onScroll, { passive: true });
    return () => { cancel?.(); main.removeEventListener('scroll', onScroll); };
  }, [key, nav]);
  useEffect(() => {
    rememberPath(pathname);
    if (nav !== 'POP') document.getElementById('main')?.scrollTo(0, 0);
    const id = setTimeout(() => setAnnounce(document.querySelector('main h1')?.textContent?.trim() ?? ''), 350);
    return () => clearTimeout(id);
  }, [pathname, nav]);
  return (
    <>
    <p role="status" aria-live="polite" className="sr-only" data-testid="route-announcer">{announce}</p>
    <m.div key={pathname} className={fill ? 'h-full' : 'min-h-full'} initial={{ opacity: 0, x }} animate={{ opacity: 1, x: 0 }}
      transition={tab ? { duration: 0.18, ease: EASE_STANDARD } : { duration: 0.32, ease: EASE_OUT_EXPO }}>
      <Outlet />
    </m.div>
    </>
  );
}

function SearchShortcut() {
  const go = useNavigate();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (isSearchShortcut(e, !!document.querySelector('[role="dialog"]'))) { e.preventDefault(); go('/search'); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go]);
  return null;
}

function OfflineBanner() {
  const online = useOnline();
  const { t } = useT();
  if (online) return null;
  return (
    <div role="status" data-testid="offline-banner" className="sticky top-0 z-[1400] flex items-center gap-2 bg-warn/15 px-4 py-2.5 text-[0.9375rem] font-medium backdrop-blur">
      <WifiOff className="h-5 w-5 shrink-0" aria-hidden /> <span>{t('net.offline')}</span>
    </div>
  );
}

function Shell({ status, onAck }: { status: AccountStatus; onAck: () => void }) {
  const { t } = useT();
  return (
    <div className="fixed inset-0 flex flex-col md:flex-row">
      <Nav />
      <main id="main" tabIndex={-1} className="focus:outline-none min-h-0 flex-1 overflow-y-auto pb-[calc(49px+env(safe-area-inset-bottom))] md:pb-0">
        <OfflineBanner />
        {status.status === 'warned' && (
          <div role="alert" className="m-3 flex flex-wrap items-center gap-3 rounded-[20px] bg-warn/12 p-4 text-[0.9375rem]" data-testid="warning-banner">
            <p className="min-w-0 flex-1"><strong>{t('as.warn')}</strong> {status.note || t('as.warnDefault')}</p>
            <Button size="sm" onClick={onAck}>{t('as.ack')}</Button>
          </div>
        )}
        <RouteTransition />
        <SearchShortcut />
      </main>
    </div>
  );
}

/** Everything inside needs a signed-in user with a profile. */
export function AppShell() {
  const { t } = useT();
  const { profile, profileLoading, profileError, refreshProfile } = useAuth();
  const logOut = useSignOut();
  // after moving to another screen, keyboard and screen-reader users start at its content, not on the old link
  const { pathname } = useLocation();
  const last = useRef(pathname);
  useEffect(() => {
    if (last.current === pathname) return;
    last.current = pathname;
    const main = document.getElementById('main');
    if (main && !main.contains(document.activeElement)) main.focus({ preventScroll: true });
  }, [pathname]);
  if (!profile) {
    if (profileLoading || !profileError) return <div className="grid h-dvh place-items-center"><Spinner label={t('as.loadingP')} /></div>;
    return (
      <div className="grid h-dvh place-items-center p-6">
        <div className="card max-w-sm space-y-3 p-6 text-center" role="alert">
          <p className="font-bold">{profileError}</p>
          <div className="flex justify-center gap-2"><Button onClick={() => void refreshProfile()}>{t('as.retry')}</Button><Button variant="ghost" onClick={logOut}>{t('as.logout')}</Button></div>
        </div>
      </div>
    );
  }
  return <StatusGate />;
}

/** Suspended/banned people see a notice instead of the app; a warning shows as a banner. */
function StatusGate() {
  const { t } = useT();
  const logOut = useSignOut();
  const { toast } = useToast();
  const [status, setStatus] = useState<AccountStatus | null>(null);
  const refresh = useCallback(() => { void api.moderation.myStatus().then(setStatus).catch(() => setStatus((s) => s ?? { status: 'active' })); }, []);
  useEffect(() => { void registerPush(); }, []);
  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 60000);
    return () => clearInterval(t);
  }, [refresh]);
  if (!status) return <div className="grid h-dvh place-items-center"><Spinner label={t('as.loading')} /></div>;
  if (status.status === 'suspended' || status.status === 'banned') {
    const banned = status.status === 'banned';
    return (
      <div className="grid min-h-dvh place-items-center p-6">
        <div className="card max-w-sm space-y-3 p-6 text-center" role="alert" data-testid="restricted">
          <p className="text-xl font-bold">{t(banned ? 'as.banned' : 'as.susp')}</p>
          {!banned && status.until && <p className="text-sm text-muted">{t('gate.until').replace('{when}', () => new Date(status.until!).toLocaleString(deviceLocale()))}</p>}
          {status.note && <p className="rounded-xl bg-[rgb(var(--fill)/0.14)] p-3 text-sm">{status.note}</p>}
          <p className="text-sm text-muted">{t('as.restricted')}</p>
          <AppealForm />
          <ExportData />
          <DeleteAccount onDeleted={logOut} />
          <Button variant="ghost" onClick={logOut}>{t('as.logout')}</Button>
        </div>
      </div>
    );
  }
  return (
    <PresenceProvider>
      <SocialProvider>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[5000] focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2">{t('as.skip')}</a>
        <Shell status={status} onAck={() => { void api.moderation.ackWarning().then(refresh).catch((e) => toast({ title: friendlyMessage(e), tone: 'error' })); }} />
      </SocialProvider>
    </PresenceProvider>
  );
}
