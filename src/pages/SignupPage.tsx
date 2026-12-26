import { UserPlus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { SelectField, TextField } from '../components/ui/Field';
import { CAMPUS } from '../config/campus';
import { BRANCHES, COURSES, MAX_AGE, MIN_AGE, YEARS } from '../config/options';
import { useT } from '../hooks/useT';
import { api } from '../lib/api';
import { friendlyMessage } from '../lib/errors';
import type { SignUpInput } from '../lib/types';
import { validateEmail, validateSignUp, type SignUpErrors } from '../lib/validation';
import { GoogleButton } from '../components/GoogleButton';
import { AuthLayout } from './AuthLayout';

export default function SignupPage() {
  const { t } = useT();
  const loc = useLocation();   // the page asked for while signed out, carried between these two screens
  const [f, setF] = useState({ fullName: '', email: '', usn: '', branch: '', course: '', year: '', age: '', password: '' });
  const [terms, setTerms] = useState(false);
  const [noUsn, setNoUsn] = useState(false);
  const [errors, setErrors] = useState<SignUpErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState<string | null>(null);

  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  const toInput = (): SignUpInput => ({
    fullName: f.fullName, email: f.email, usn: f.usn, branch: f.branch, course: f.course,
    year: Number(f.year), age: Number(f.age), password: f.password, acceptedTerms: terms, noUsn,
  });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const errs = validateSignUp(toInput());
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const res = await api.auth.signUp(toInput());
      if (res.needsEmailConfirmation) setConfirmEmail(f.email.trim());
    } catch (err) {
      setFormError(friendlyMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (confirmEmail) {
    return (
      <AuthLayout title={t('su.inbox')} footer={<Link to="/login" state={loc.state} className="font-bold text-accent hover:underline">{t('au.back')}</Link>}>
        <p className="text-sm text-muted" role="status">
          {t('su.sentA')} <strong className="text-ink">{confirmEmail}</strong>{t('su.sentB')}
        </p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title={t('su.title')}
      subtitle={t('su.use').replace('{d}', CAMPUS.allowedEmailDomains.length ? '@' + CAMPUS.allowedEmailDomains.join(' / @') : t('su.college'))}
      footer={<>{t('su.have')} <Link to="/login" state={loc.state} className="font-bold text-accent hover:underline">{t('au.login')}</Link></>}
    >
      <GoogleButton label={t('su.google')} onError={setFormError} />
      <form onSubmit={submit} className="space-y-4" noValidate>
        <TextField label={t('su.name')} autoComplete="name" maxLength={80} value={f.fullName} onChange={set('fullName')} error={errors.fullName} />
        <TextField label={t('au.email')} type="email" autoComplete="email" inputMode="email" value={f.email} onChange={set('email')} error={errors.email}
          onBlur={() => { const m = validateEmail(f.email); if (f.email) setErrors((s) => ({ ...s, email: m ?? undefined })); }} />
        <TextField label="USN" autoCapitalize="characters" value={noUsn ? '' : f.usn} disabled={noUsn} onChange={set('usn')} error={errors.usn} hint={t('su.usnH')} />
        <label className="-mt-2 flex min-h-11 items-center gap-1 text-sm">
          <span className="-ml-2.5 grid h-11 w-11 shrink-0 place-items-center" data-testid="no-usn-hit">
            <input type="checkbox" checked={noUsn} onChange={(e) => setNoUsn(e.target.checked)} className="h-5 w-5 accent-[#0066d6]" data-testid="no-usn" />
          </span>
          <span>{t('su.noUsn')}</span>
        </label>
        <div className="grid grid-cols-2 gap-3">
          <SelectField label={t('su.branch')} value={f.branch} onChange={set('branch')} error={errors.branch}>
            <option value="">{t('su.select')}</option>{BRANCHES.map((b) => <option key={b}>{b}</option>)}
          </SelectField>
          <SelectField label={t('su.course')} value={f.course} onChange={set('course')} error={errors.course}>
            <option value="">{t('su.select')}</option>{COURSES.map((c) => <option key={c}>{c}</option>)}
          </SelectField>
          <SelectField label={t('su.year')} value={f.year} onChange={set('year')} error={errors.year}>
            <option value="">{t('su.select')}</option>{YEARS.map((y) => <option key={y} value={y}>{t('find.s.year').replace('{n}', String(y))}</option>)}
          </SelectField>
          <TextField label={t('su.age')} type="number" inputMode="numeric" min={MIN_AGE} max={MAX_AGE} value={f.age} onChange={set('age')} error={errors.age} hint={t('su.only').replace('{n}', String(MIN_AGE))} />
        </div>
        <TextField label={t('au.password')} type="password" autoComplete="new-password" value={f.password} onChange={set('password')} error={errors.password} hint={t('au.pwHint')} />
        <div>
          <label className="flex items-start gap-3 text-sm">
            {/* 44 x 44 tap area (A-01): the span is inside the label, so a tap anywhere in it toggles the box; negative margin keeps the layout */}
            <span className="-m-2.5 grid h-11 w-11 shrink-0 place-items-center" data-testid="terms-hit">
              <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} aria-invalid={!!errors.acceptedTerms}
                className="h-6 w-6 accent-[#0066d6]" />
            </span>
            <span>I am {MIN_AGE} or older and I agree to the <Link to="/terms" target="_blank" className="font-bold text-accent hover:underline">Terms</Link> and <Link to="/privacy" target="_blank" className="font-bold text-accent hover:underline">Privacy Policy</Link>.</span>
          </label>
          {errors.acceptedTerms && <p role="alert" className="mt-1 text-[0.8125rem] font-medium text-danger">{errors.acceptedTerms}</p>}
        </div>
        {formError && <p role="alert" className="rounded-[14px] bg-danger/[0.08] px-3.5 py-2.5 text-[0.9375rem] font-semibold text-danger">{formError}</p>}
        <Button type="submit" variant="primary" size="lg" full loading={busy} icon={<UserPlus className="h-5 w-5" aria-hidden />}>{t('su.signup')}</Button>
      </form>
    </AuthLayout>
  );
}
