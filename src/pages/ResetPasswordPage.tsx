import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { Spinner } from '../components/ui/Feedback';
import { TextField } from '../components/ui/Field';
import { useAuth } from '../context/AuthContext';
import { useT } from '../hooks/useT';
import { api } from '../lib/api';
import { friendlyMessage } from '../lib/errors';
import { validatePassword } from '../lib/validation';
import { AuthLayout } from './AuthLayout';

/** Landing page of the emailed reset link (Supabase signs the user in with a recovery session). */
export default function ResetPasswordPage() {
  const { status } = useAuth();
  const { t } = useT();
  const nav = useNavigate();
  const [pw, setPw] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (status === 'loading') return <div className="grid min-h-dvh place-items-center"><Spinner /></div>;
  if (status === 'signedOut') {
    return (
      <AuthLayout title={t('au.expired')} footer={<Link to="/login" className="font-bold text-accent hover:underline">{t('au.back')}</Link>}>
        <p className="text-sm text-muted">{t('au.expiredB')} <Link to="/forgot-password" className="font-bold text-accent hover:underline">{t('au.requestNew')}</Link>.</p>
      </AuthLayout>
    );
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const v = validatePassword(pw);
    if (v) { setError(v); return; }
    setBusy(true); setError(null);
    try { await api.auth.updatePassword(pw); nav('/dashboard', { replace: true }); }
    catch (err) { setError(friendlyMessage(err)); setBusy(false); }
  }

  return (
    <AuthLayout title={t('au.chooseNew')}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <TextField label={t('au.newPw')} type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} error={error} hint={t('au.pwHint')} />
        <Button type="submit" variant="primary" size="lg" full loading={busy}>{t('au.savePw')}</Button>
      </form>
    </AuthLayout>
  );
}
