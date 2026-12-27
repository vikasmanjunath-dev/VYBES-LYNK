import { ArrowLeft, Mail, Phone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Logo } from '../components/layout/Logo';
import { useT } from '../hooks/useT';
import type { Key } from '../lib/i18n';
import { CAMPUS } from '../config/campus';

const HELPLINES: [string, Key][] = [['112', 'sf.h112'], ['181', 'sf.h181'], ['1930', 'sf.h1930']];

/** Public page: who moderates, how fast they answer, and who to call when something cannot wait. */
export default function SafetyPage() {
  const c = CAMPUS;
  const { t } = useT();
  const hasContact = c.safetyContactName || c.safetyContactPhone || c.safetyContactEmail;
  return (
    <main id="main" className="mx-auto min-h-dvh w-full max-w-2xl px-5 py-8">
      <div className="mb-6 flex items-center justify-between">
        <Logo />
        <Link to="/" className="inline-flex min-h-[44px] items-center gap-1 text-sm font-bold text-accent hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden />{t('sf.back')}</Link>
      </div>
      <h1 className="text-3xl font-bold tracking-tight">{t('sf.title')}</h1>

      <section className="mt-6 rounded-[18px] bg-danger/[0.08] p-4" aria-labelledby="emergency-h">
        <h2 id="emergency-h" className="text-lg font-bold text-ink">{t('sf.emergency')}</h2>
        <p className="mt-1 text-[0.9375rem]">{t('sf.danger')}</p>
        <ul className="mt-3 space-y-2">
          {HELPLINES.map(([n, what]) => (
            <li key={n}><a href={`tel:${n}`} className="hit44 inline-flex items-center gap-2 font-bold text-ink underline hover:underline"><Phone className="h-4 w-4 text-danger" aria-hidden />{n}</a> <span className="text-sm text-muted">{t(what)}</span></li>
          ))}
        </ul>
        <div className="mt-4 border-t-[0.5px] border-line pt-3" data-testid="college-contact">
          <p className="font-bold">{t('sf.contact')}{c.safetyContactName ? `: ${c.safetyContactName}` : ''}</p>
          {hasContact ? (
            <p className="mt-1 flex flex-wrap gap-x-5 gap-y-1">
              {c.safetyContactPhone && <a href={`tel:${c.safetyContactPhone.replace(/[^+\d]/g, '')}`} className="hit44 inline-flex items-center gap-2 font-bold text-accent hover:underline"><Phone className="h-4 w-4" aria-hidden />{c.safetyContactPhone}</a>}
              {c.safetyContactEmail && <a href={`mailto:${c.safetyContactEmail}`} className="hit44 inline-flex items-center gap-2 font-bold text-accent hover:underline"><Mail className="h-4 w-4" aria-hidden />{c.safetyContactEmail}</a>}
            </p>
          ) : <p className="mt-1 text-sm text-muted">{t('sf.noContact')}</p>}
        </div>
      </section>

      <section className="mt-6 space-y-2 text-[0.9375rem] leading-relaxed">
        <h2 className="text-lg font-bold">{t('sf.mods')}</h2>
        {c.moderatorNames.length > 0 && <p data-testid="moderator-names">{t('sf.yourMods')} <b>{c.moderatorNames.join(', ')}</b>.</p>}
        <p>{t('sf.reply')} <b>{t('sf.within').replace('{n}', String(c.moderationSlaHours))}</b>{t('sf.how')}</p>
        {c.contactEmail && <p>{t('sf.unhappy')} <a href={`mailto:${c.contactEmail}`} className="font-bold text-accent hover:underline">{c.contactEmail}</a>.</p>}
      </section>

      <section className="mt-6 space-y-2 text-[0.9375rem] leading-relaxed">
        <h2 className="text-lg font-bold">{t('sf.marks')}</h2>
        <p>{t('sf.marksB')}</p>
        <h2 className="pt-2 text-lg font-bold">{t('sf.stay')}</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>{t('sf.s1')}</li>
          <li>{t('sf.s2')}</li>
          <li>{t('sf.s3')}</li>
        </ul>
        <Link to="/tools/help" className="inline-flex min-h-11 items-center font-bold text-accent hover:underline">{t('sf.tools')}</Link>
      </section>
    </main>
  );
}
