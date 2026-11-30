import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { TextField } from '../components/ui/Field';
import { useT } from '../hooks/useT';
import { api } from '../lib/api';
import { friendlyMessage } from '../lib/errors';
import { validateEmail } from '../lib/validation';
import { AuthLayout } from './AuthLayout';

export default function ForgotPasswordPage() {
  const { t } = useT();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const v = validateEmail(email, []);
    if (v) { setError(v); return; }
    setBusy(true); setError(null);
    try { await api.auth.requestPasswordReset(email); setSent(true); }
    catch (err) { setError(friendlyMessage(err)); }
    finally { setBusy(false); }
  }

  return (
    <AuthLayout title={t('au.resetT')} subtitle={t('au.resetS')} footer={<Link to="/login" className="font-bold text-accent hover:underline">{t('au.back')}</Link>}>
      {sent ? (
        <p role="status" className="text-sm text-muted">{t('au.sentA')} <strong className="text-ink">{email}</strong>{t('au.sentB')}</p>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <TextField label={t('au.email')} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={error} />
          <Button type="submit" variant="primary" size="lg" full loading={busy}>{t('au.send')}</Button>
        </form>
      )}
    </AuthLayout>
  );
}
