import { LogIn } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { TextField } from '../components/ui/Field';
import { useT } from '../hooks/useT';
import { api, isDemo } from '../lib/api';
import { DEMO_LOGIN_EMAIL, DEMO_PASSWORD } from '../lib/api/demoLogin';
import { friendlyMessage } from '../lib/errors';
import { GoogleButton } from '../components/GoogleButton';
import { AuthLayout } from './AuthLayout';

export default function LoginPage() {
  const { t } = useT();
  const loc = useLocation();   // the page asked for while signed out, carried between these two screens
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) { setError(t('au.need')); return; }
    setBusy(true);
    try {
      await api.auth.signIn(email, password);
      // AuthProvider picks up the new session and the route guard redirects.
    } catch (err) {
      setError(friendlyMessage(err));
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title={t('au.welcome')}
      subtitle={t('au.sub')}
      footer={<>{t('au.new')} <Link to="/signup" state={loc.state} className="font-bold text-accent hover:underline">{t('au.create')}</Link></>}
    >
      {isDemo && (
        <div className="mb-4 rounded-[14px] bg-accent/10 p-3 text-[0.8125rem] text-ink" data-testid="demo-banner">
          <strong>Demo mode</strong> - runs entirely in your browser with fake students. Try{' '}
          <button type="button" className="hit44 font-bold text-ink underline" onClick={() => { setEmail(DEMO_LOGIN_EMAIL); setPassword(DEMO_PASSWORD); }}>
            {DEMO_LOGIN_EMAIL}
          </button>{' '}
          / <code>{DEMO_PASSWORD}</code>, or sign up.
        </div>
      )}
      <GoogleButton label={t('au.google')} onError={setError} />
      <form onSubmit={submit} className="space-y-4" noValidate>
        <TextField label={t('au.email')} type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <TextField label={t('au.password')} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p role="alert" className="rounded-[14px] bg-danger/[0.08] px-3.5 py-2.5 text-[0.9375rem] font-semibold text-danger">{error}</p>}
        <Button type="submit" variant="primary" size="lg" full loading={busy} icon={<LogIn className="h-5 w-5" aria-hidden />}>{t('au.login')}</Button>
        <p className="text-center text-sm"><Link to="/forgot-password" className="font-semibold text-accent hover:underline">{t('au.forgot')}</Link></p>
      </form>
    </AuthLayout>
  );
}
