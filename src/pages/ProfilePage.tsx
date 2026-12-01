import { Camera, Download, Lock, LogOut, ShieldCheck, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { isSameShape, useSessionState } from '../hooks/useSessionState';
import { writeSession } from '../lib/sessionState';
import { clearDeviceTraces } from '../lib/deviceData';
import { Page, Section } from '../components/layout/Page';
import { TagInput } from '../components/TagInput';
import { badgesFor } from '../lib/badges';
import { ShareCard } from '../components/ShareCard';
import { VibeQuiz } from '../components/VibeQuiz';
import { VibeArchetype } from '../components/VibeArchetype';
import { VerificationSection } from '../components/VerificationSection';
import { VerifyMark } from '../components/VerifyMark';
import { useT } from '../hooks/useT';
import { LANGS, type Lang } from '../lib/i18n';
import { setReduceMotion, useReduceMotionPref } from '../lib/motionPref';
import { loadTextSize, saveTextSize, TEXT_SIZES, type TextSize } from '../lib/textSize';
import { FeedbackSection } from '../components/FeedbackSection';
import { DeviceDataSection } from '../components/DeviceDataSection';
import { InviteSection, MyReportsSection, NotifyTypesSection, QuietHoursSection } from '../components/TrustSections';
import { Avatar } from '../components/ui/Avatar';
import { Button } from '../components/ui/Button';
import { Segmented, ToggleChip } from '../components/ui/Chip';
import { EmptyState, ErrorState, Spinner } from '../components/ui/Feedback';
import { SelectField, TextAreaField, TextField } from '../components/ui/Field';
import { Modal } from '../components/ui/Modal';
import { Toggle } from '../components/ui/Toggle';
import { useAuth } from '../context/AuthContext';
import { usePresence } from '../context/PresenceContext';
import { useToast } from '../context/ToastContext';
import { BRANCHES, COURSES, MAX_AGE, MAX_BIO, MAX_VIBES, MIN_AGE, VIBES, YEARS } from '../config/options';
import { useAsync } from '../hooks/useAsync';
import type { MapVisibility } from '../lib/types';
import { api } from '../lib/api';
import { friendlyMessage } from '../lib/errors';
import { resizeImage } from '../lib/image';
import { useTheme, type ThemePref } from '../lib/theme';
import { cleanInterests, validateProfileText } from '../lib/validation';

export default function ProfilePage() {
  const { t } = useT();
  const { profile, setProfile, signOut } = useAuth();
  const { toast } = useToast();
  const admin = useAsync(() => api.moderation.amIAdmin().catch(() => false), []);
  if (!profile) return null;

  return (
    <Page title={t('pr.title')} subtitle={t('pr.sub')}>
      <EditProfile key={profile.id} />
      <Section title={t('prof.milestones')} id="badges-heading"><BadgesSection /></Section>
      <Section title={t('prof.card')} id="card-heading"><ShareCard /></Section>
      <Section title={t('prof.quiz')} id="quiz-heading"><QuizSection /></Section>
      <Section title={t('prof.verification')} id="verification-heading"><VerificationSection /></Section>
      <Section title={t('prof.privacy')} id="privacy-heading"><PrivacySection /></Section>
      <Section title={t('prof.blocked')} id="blocked-heading"><BlockedSection /></Section>
      <Section title={t('prof.muted')} id="muted-heading"><MutedSection /></Section>
      <Section title={t('prof.invite')} id="invite-heading"><InviteSection /></Section>
      <Section title={t('prof.notifications')} id="notifications-heading"><NotifyTypesSection /><QuietHoursSection /></Section>
      <Section title={t('prof.device')} id="device-heading"><DeviceDataSection /></Section>
      <Section title={t('prof.reports')} id="reports-heading"><MyReportsSection /></Section>
      <Section title={t('prof.appearance')} id="appearance-heading"><AppearanceSection /></Section>
      <Section title={t('prof.feedback')} id="feedback-heading"><FeedbackSection /></Section>
      <Section title={t('prof.account')} id="account-heading">
        <div className="card grid gap-2 p-4">
          <Button full icon={<LogOut className="h-4 w-4" aria-hidden />} onClick={() => void signOut().catch((e) => toast({ title: friendlyMessage(e), tone: 'error' }))}>{t('pr.logout')}</Button>
          {admin.data && <Link to="/admin" className="block"><Button full icon={<ShieldCheck className="h-4 w-4" aria-hidden />}>{t('pr.moderation')}</Button></Link>}
          <p className="flex flex-wrap justify-center gap-x-3 gap-y-2 pt-1 text-[0.8125rem] text-muted [&_a]:whitespace-nowrap"><Link to="/safety" className="hit44 font-bold text-accent hover:underline">{t('sf.title')}</Link> <Link to="/privacy" className="hit44 font-bold text-accent hover:underline">{t('pr.privacyP')}</Link> <Link to="/terms" className="hit44 font-bold text-accent hover:underline">{t('pr.terms')}</Link></p>
          <ExportData />
          <DeleteAccount onDeleted={() => setProfile(profile)} />
        </div>
      </Section>
    </Page>
  );
}

function EditProfile() {
  const { t } = useT();
  const { profile, setProfile } = useAuth();
  const { toast } = useToast();
  const priv = useAsync(() => api.profiles.getPrivate(), []);
  const fileRef = useRef<HTMLInputElement>(null);
  const p = profile!;
  const saved = { full_name: p.full_name, branch: p.branch, course: p.course, year: String(p.year), bio: p.bio, vibes: p.vibes, interests: p.interests };
  // Unsaved edits survive moving to another screen (this tab only, per account, cleared at log out).
  const draftKey = `draft:profile:${p.id}`;
  const [f, setF] = useSessionState(draftKey, saved, isSameShape(saved));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const dirty = JSON.stringify(f) !== JSON.stringify(saved);
  useEffect(() => { if (!dirty) writeSession(draftKey, f, () => true); }, [dirty, draftKey, f]);

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast({ title: t('pr.image'), tone: 'error' }); return; }
    setPhotoBusy(true);
    try {
      const small = await resizeImage(file, 512);
      if (small.size > 2 * 1024 * 1024) throw new Error('Image is too large (max 2 MB).');
      const url = await api.profiles.uploadAvatar(small);
      setProfile(await api.profiles.update({ avatar_url: url }));
      toast({ title: t('pr.photoOk'), tone: 'success' });
    } catch (e) {
      toast({ title: friendlyMessage(e), tone: 'error' });
    } finally { setPhotoBusy(false); if (fileRef.current) fileRef.current.value = ''; }
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    const name = f.full_name.trim();
    if (name.length < 2 || name.length > 80) errs.full_name = t('pr.needName');
    if (!f.branch) errs.branch = t('pr.needBranch');
    if (!f.course) errs.course = t('pr.needCourse');
    const textErr = validateProfileText({ bio: f.bio, interests: f.interests, vibes: f.vibes });
    if (textErr) errs.bio = textErr;
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const updated = await api.profiles.update({
        full_name: name, branch: f.branch, course: f.course, year: Number(f.year),
        bio: f.bio.trim(), vibes: f.vibes, interests: cleanInterests(f.interests),
      });
      setProfile(updated);
      setF({ full_name: updated.full_name, branch: updated.branch, course: updated.course, year: String(updated.year), bio: updated.bio, vibes: updated.vibes, interests: updated.interests });
      toast({ title: t('pr.saved'), tone: 'success' });
    } catch (err) {
      toast({ title: friendlyMessage(err), tone: 'error' });
    } finally { setBusy(false); }
  }

  const toggleVibe = (v: string) =>
    setF((s) => ({ ...s, vibes: s.vibes.includes(v) ? s.vibes.filter((x) => x !== v) : s.vibes.length >= MAX_VIBES ? s.vibes : [...s.vibes, v] }));

  return (
    <form onSubmit={save} className="card space-y-5 p-5" noValidate aria-label={t('pr.edit')}>
      <div className="flex items-center gap-4">
        <div className="relative">
          <Avatar name={p.full_name} id={p.id} url={p.avatar_url} size="xl" />
          <button type="button" onClick={() => fileRef.current?.click()} disabled={photoBusy} aria-label={t('pr.photo')}
            className="absolute -bottom-1.5 -right-1.5 grid h-11 w-11 place-items-center rounded-full bg-grad text-white shadow-[0_2px_6px_rgb(0_0_0/0.25)] active:scale-95">
            {photoBusy ? <Spinner label="" /> : <Camera className="h-4 w-4" aria-hidden />}
          </button>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden data-testid="photo-input" onChange={(e) => void onPhoto(e.target.files?.[0])} />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5"><p className="min-w-0 truncate text-xl font-bold">{p.full_name}</p><VerifyMark id={p.id} /></div>
          <p className="text-sm text-muted">USN <span className="font-bold text-ink" data-testid="my-usn">{priv.data?.usn ?? '…'}</span></p>
          <p className="flex items-center gap-1 text-[0.8125rem] text-muted"><Lock className="h-3.5 w-3.5" aria-hidden /> {t('pr.onlyYou')}</p>
        </div>
      </div>

      <TextField label={t('su.name')} value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} error={errors.full_name} />
      <div className="grid grid-cols-2 gap-3">
        <SelectField label={t('su.branch')} value={f.branch} onChange={(e) => setF({ ...f, branch: e.target.value })} error={errors.branch}>
          {!BRANCHES.includes(f.branch) && <option>{f.branch}</option>}{BRANCHES.map((b) => <option key={b}>{b}</option>)}
        </SelectField>
        <SelectField label={t('su.course')} value={f.course} onChange={(e) => setF({ ...f, course: e.target.value })} error={errors.course}>
          {!COURSES.includes(f.course) && <option>{f.course}</option>}{COURSES.map((c) => <option key={c}>{c}</option>)}
        </SelectField>
        <SelectField label={t('su.year')} value={f.year} onChange={(e) => setF({ ...f, year: e.target.value })}>
          {YEARS.map((y) => <option key={y} value={y}>{t('find.s.year').replace('{n}', String(y))}</option>)}
        </SelectField>
      </div>
      <TextAreaField label={t('pr.bio')} maxLength={MAX_BIO} value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} error={errors.bio}
        hint={`${f.bio.length}/${MAX_BIO}`} placeholder={t('pr.bioPh')} />
      <div>
        <p id="vibes-pick" className="mb-2 text-sm font-semibold">{t('pr.vibes')} <span className="font-normal text-muted">{t('pr.pickUp').replaceAll('{max}', String(MAX_VIBES)).replace('{n}', String(f.vibes.length))}</span></p>
        <div className="flex flex-wrap gap-2" role="group" aria-labelledby="vibes-pick">
          {VIBES.map((v) => <ToggleChip key={v} selected={f.vibes.includes(v)} disabled={f.vibes.length >= MAX_VIBES} onClick={() => toggleVibe(v)}>{v}</ToggleChip>)}
        </div>
      </div>
      <TagInput label={t('pr.interests')} value={f.interests} onChange={(interests) => setF({ ...f, interests })} />
      <div className="flex items-center justify-end gap-3">
        {dirty && <span className="text-sm font-semibold text-muted">{t('pr.unsaved')}</span>}
        {dirty && <Button type="button" variant="ghost" onClick={() => { setF(saved); setErrors({}); }}>{t('pr.discard')}</Button>}
        <Button type="submit" variant="primary" loading={busy} disabled={!dirty}>{t('pr.save')}</Button>
      </div>
    </form>
  );
}

function PrivacySection() {
  const { t } = useT();
  const { toast } = useToast();
  const presence = usePresence();
  const { refreshProfile } = useAuth();
  const priv = useAsync(() => api.profiles.getPrivate(), []);
  const [busy, setBusy] = useState<string | null>(null);
  const [phone, setPhone] = useState<string | null>(null);
  const [age, setAge] = useState<string | null>(null);

  if (priv.error) return <ErrorState message={priv.error} onRetry={priv.reload} />;
  if (!priv.data) return <Spinner />;
  const d = priv.data;

  async function update(key: string, patch: Parameters<typeof api.profiles.updatePrivate>[0]) {
    setBusy(key);
    try { await api.profiles.updatePrivate(patch); priv.reload(); if ('age' in patch || 'show_age' in patch) await refreshProfile(); }
    catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); }
    finally { setBusy(null); }
  }

  const phoneValue = phone ?? d.phone ?? '';
  const ageValue = age ?? String(d.age);
  const ageInvalid = !Number.isInteger(Number(ageValue)) || Number(ageValue) < MIN_AGE || Number(ageValue) > MAX_AGE;
  const VIS: { v: MapVisibility; label: string }[] = [{ v: 'everyone', label: t('pr.everyone') }, { v: 'connections', label: t('pr.connOnly') }];
  return (
    <div className="card rows overflow-hidden">
      <p className="p-4 text-sm text-muted">
        {t('pr.neverA')} <strong className="text-ink">{t('pr.never')}</strong> {t('pr.neverB')}
      </p>
      <Row title={t('pr.showAge')} desc={t('pr.showAgeD')} checked={d.show_age} busy={busy === 'showage'} onChange={(v) => update('showage', { show_age: v })} />
      <div className="flex items-end gap-2 p-4">
        <TextField className="flex-1" label={t('su.age')} type="number" inputMode="numeric" min={MIN_AGE} max={MAX_AGE} value={ageValue} onChange={(e) => setAge(e.target.value)}
          error={ageInvalid ? t('pr.mustBe').replace('{a}', String(MIN_AGE)).replace('{b}', String(MAX_AGE)) : null} />
        <Button disabled={ageInvalid || ageValue === String(d.age)} loading={busy === 'saveage'} onClick={() => void update('saveage', { age: Number(ageValue) }).then(() => setAge(null))}>{t('ed.save')}</Button>
      </div>
      <div className="space-y-2 p-4">
        <p className="text-[1.0625rem] font-semibold">{t('pr.who')}</p>
        <p className="text-[0.8125rem] text-muted">{t('pr.whoD')}</p>
        <Segmented<MapVisibility> label={t('pr.who')} value={d.visibility}
          onChange={(v) => { if (busy !== 'vis' && d.visibility !== v) void update('vis', { visibility: v }); }}
          options={VIS.map((o) => ({ value: o.v, label: o.label }))} />
      </div>
      <Row title={t('pr.shareEmail')} desc={t('pr.shareEmailD')} checked={d.share_email} busy={busy === 'email'} onChange={(v) => update('email', { share_email: v })} />
      <div className="space-y-3 p-4">
        <Row bare title={t('pr.sharePhone')} desc={t('pr.sharePhoneD')} checked={d.share_phone} busy={busy === 'phone'} disabled={!d.phone}
          onChange={(v) => update('phone', { share_phone: v })} />
        <div className="flex items-end gap-2">
          <TextField className="flex-1" label={t('pr.phone')} type="tel" inputMode="tel" placeholder="+91 98765 43210" value={phoneValue} onChange={(e) => setPhone(e.target.value)} />
          <Button disabled={phoneValue === (d.phone ?? '')} loading={busy === 'savephone'} onClick={() => {
            const v = phoneValue.trim();
            if (v && !/^\+?[0-9 ()-]{7,20}$/.test(v)) { toast({ title: t('pr.badPhone'), tone: 'error' }); return; }
            void update('savephone', { phone: v || null, ...(v ? {} : { share_phone: false }) }).then(() => setPhone(null));
          }}>{t('ed.save')}</Button>
        </div>
      </div>
      <Row title={t('pr.shareUsn')} desc={t('pr.shareUsnD')} checked={d.share_usn} busy={busy === 'usn'} onChange={(v) => update('usn', { share_usn: v })} />
      <Row title={t('pr.ghost')} desc={t('pr.ghostD')} checked={presence.ghost} busy={busy === 'ghost'}
        onChange={async (v) => { setBusy('ghost'); try { await presence.setGhost(v); } catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); } finally { setBusy(null); } }} />
      <p className="p-4 text-[0.8125rem] text-muted">
        {t(d.location_consent_at ? 'pr.locYes' : 'pr.locNo')}
      </p>
    </div>
  );
}

function Row({ title, desc, checked, onChange, busy, disabled, bare }: { title: string; desc: string; checked: boolean; onChange: (v: boolean) => void; busy?: boolean; disabled?: boolean; bare?: boolean }) {
  return (
    <div className={bare ? 'flex items-center justify-between gap-4' : 'flex items-center justify-between gap-4 p-4'}>
      <div><p className="text-[1.0625rem] font-semibold">{title}</p><p className="text-[0.8125rem] text-muted">{desc}</p></div>
      <Toggle checked={checked} onChange={onChange} label={title} busy={busy} disabled={disabled} />
    </div>
  );
}

function BadgesSection() {
  const { t } = useT();
  const m = useAsync(() => api.milestones.mine(), []);
  if (m.error) return <ErrorState message={m.error} onRetry={m.reload} />;
  if (!m.data) return <Spinner />;
  const list = badgesFor(m.data);
  const earned = list.filter((b) => b.earned).length;
  return (
    <div className="space-y-2">
      <p className="text-sm text-muted" data-testid="badges-count">{t('pr.earned').replace('{n}', String(earned)).replace('{t}', String(list.length))}</p>
      <ul className="card grid grid-cols-2 gap-2 p-3" aria-label={t('pr.milestones')} data-testid="badges-grid">
        {list.map((b) => (
          <li key={b.id} className={`rounded-[12px] p-3 text-sm ${b.earned ? 'bg-accent/10' : 'bg-[rgb(var(--fill)/0.08)]'}`}>
            <b className={b.earned ? 'text-accent' : ''}>{b.earned ? '✓ ' : ''}{b.label}</b>
            {!b.earned && <span className="block text-[0.8125rem] text-muted">{b.hint}{b.progress && b.progress.need > 1 ? ` (${b.progress.have}/${b.progress.need})` : ''}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

function QuizSection() {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const mine = useAsync(() => api.vibeResult.mine(), [open]);
  return open ? <VibeQuiz onDone={() => setOpen(false)} /> : (
    <div className="card space-y-3 p-4">
      <VibeArchetype result={mine.data} withBlurb />
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted">{t('pr.quizP')}</p>
        <Button size="sm" onClick={() => setOpen(true)}>{t(mine.data ? 'pr.retake' : 'pr.take')}</Button>
      </div>
    </div>
  );
}

function BlockedSection() {
  const { t } = useT();
  const { toast } = useToast();
  const blocked = useAsync(() => api.safety.listBlocked(), []);
  if (blocked.error) return <ErrorState message={blocked.error} onRetry={blocked.reload} />;
  if (!blocked.data) return <Spinner />;
  if (blocked.data.length === 0) return <EmptyState title={t('pr.noBlocked')}>{t('pr.noBlockedH')}</EmptyState>;
  return (
    <ul className="card rows overflow-hidden">
      {blocked.data.map((b) => (
        <li key={b.id} className="flex items-center gap-3 p-3">
          <Avatar name={b.full_name} id={b.id} url={b.avatar_url} size="sm" />
          <span className="flex-1 truncate font-bold">{b.full_name}</span>
          <Button size="sm" aria-label={t('pr.unblockAria').replace('{name}', b.full_name)} onClick={async () => {
            try { await api.safety.unblock(b.id); toast({ title: t('pr.unblocked').replace('{name}', b.full_name), tone: 'success' }); blocked.reload(); }
            catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); }
          }}>{t('pr.unblock')}</Button>
        </li>
      ))}
    </ul>
  );
}

function MutedSection() {
  const { t } = useT();
  const { toast } = useToast();
  const muted = useAsync(() => api.safety.listMuted(), []);
  if (muted.error) return <ErrorState message={muted.error} onRetry={muted.reload} />;
  if (!muted.data) return <Spinner />;
  if (muted.data.length === 0) return <EmptyState title={t('pr.noMuted')}>{t('pr.noMutedH')}</EmptyState>;
  return (
    <ul className="card rows overflow-hidden">
      {muted.data.map((b) => (
        <li key={b.id} className="flex items-center gap-3 p-3">
          <Avatar name={b.full_name} id={b.id} url={b.avatar_url} size="sm" />
          <span className="flex-1 truncate font-bold">{b.full_name}</span>
          <Button size="sm" aria-label={t('pr.unmuteAria').replace('{name}', b.full_name)} onClick={async () => {
            try { await api.safety.unmute(b.id); toast({ title: t('pr.unmuted').replace('{name}', b.full_name), tone: 'success' }); muted.reload(); }
            catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); }
          }}>{t('pr.unmute')}</Button>
        </li>
      ))}
    </ul>
  );
}

function AppearanceSection() {
  const { pref, set } = useTheme();
  const { t, lang, setLang } = useT();
  const calm = useReduceMotionPref();
  const [size, setSize] = useState<TextSize>(loadTextSize);
  const opts: { v: ThemePref; label: string }[] = [{ v: 'system', label: t('pr.system') }, { v: 'light', label: t('pr.light') }, { v: 'dark', label: t('pr.dark') }];
  return (
    <div className="card p-4">
      <Segmented<ThemePref> label={t('pr.theme')} value={pref} onChange={set} options={opts.map((o) => ({ value: o.v, label: o.label }))} />
      <p className="mb-1.5 mt-4 text-[0.8125rem] font-semibold uppercase tracking-wide text-muted">{t('prof.textsize')}</p>
      <Segmented<TextSize> label={t('prof.textsize')} value={size} onChange={(v) => { setSize(v); saveTextSize(v); }} options={TEXT_SIZES.map((s) => ({ value: s.value, label: s.label }))} />
      <label className="mt-4 flex min-h-[44px] items-center justify-between gap-3">
        <span><span className="block text-[1.0625rem] font-semibold">{t('prof.reducemotion')}</span><span className="block text-[0.8125rem] text-muted">{t('prof.reducemotion.hint')}</span></span>
        <input type="checkbox" role="switch" className="hit44 relative h-6 w-11 shrink-0 accent-[rgb(var(--accent))]" checked={calm} onChange={(e) => setReduceMotion(e.target.checked)} />
      </label>
      <p className="mb-1.5 mt-4 text-[0.8125rem] font-semibold uppercase tracking-wide text-muted">{t('prof.language')}</p>
      <Segmented<Lang> label={t('prof.language')} value={lang} onChange={setLang} options={LANGS.map((l) => ({ value: l.code, label: l.label }))} />
      <p className="mt-2 text-[0.8125rem] text-muted">{t('lang.hint')}</p>
    </div>
  );
}

function ExportData() {
  const { t } = useT();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    try {
      const data = await api.auth.exportMyData();
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url; a.download = 'vybes-lynk-my-data.json'; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); }
    finally { setBusy(false); }
  }
  return <Button full icon={<Download className="h-4 w-4" aria-hidden />} loading={busy} onClick={go}>{t('pr.export')}</Button>;
}

function DeleteAccount({ onDeleted }: { onDeleted: () => void }) {
  const { t } = useT();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    // a deleted account leaves nothing behind on this device: drafts, filters, recent searches
    try { await api.auth.deleteAccount(); clearDeviceTraces(); onDeleted(); }
    catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); setBusy(false); }
  }
  return (
    <>
      <Button full variant="danger" icon={<Trash2 className="h-4 w-4" aria-hidden />} onClick={() => setOpen(true)}>{t('pr.delete')}</Button>
      <Modal open={open} onClose={() => setOpen(false)} title={t('pr.deleteQ')}>
        <p className="text-sm text-muted">{t('pr.deleteP')}</p>
        <div className="mt-3"><TextField label={t('pr.typeDelete')} value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" data-autofocus /></div>
        <div className="mt-4 flex justify-end gap-2">
          <Button onClick={() => setOpen(false)}>{t('bd.cancel')}</Button>
          <Button variant="danger" disabled={text.trim() !== 'DELETE'} loading={busy} onClick={go}>{t('pr.deleteAll')}</Button>
        </div>
      </Modal>
    </>
  );
}
