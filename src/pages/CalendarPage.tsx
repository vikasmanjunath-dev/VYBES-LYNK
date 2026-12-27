import { CalendarPlus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Page } from '../components/layout/Page';
import { Button } from '../components/ui/Button';
import { EmptyState, ErrorState, Spinner } from '../components/ui/Feedback';
import { useAsync } from '../hooks/useAsync';
import { api } from '../lib/api';
import { Chip } from '../components/ui/Chip';
import { dateLocale } from '../lib/badgeText';
import { useT } from '../hooks/useT';
import { clashingIds, dayHeading } from '../lib/calendar';
import { icsFile, icsName, eventsToIcs } from '../lib/ics';
import { useDownload } from '../hooks/useDownload';

/** My calendar: the events I am going to, by day, with one-tap export to the phone calendar. */
export default function CalendarPage() {
  const { t, lang } = useT();
  const download = useDownload();
  const ev = useAsync(() => api.events.list({ scope: 'going' }, { limit: 50, offset: 0 }), []);
  const list = (ev.data ?? []).filter((e) => e.phase !== 'ended' && e.phase !== 'cancelled').sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const days = new Map<string, typeof list>();
  for (const e of list) {
    const k = dayHeading(e.starts_at, { today: t('cal.today'), tomorrow: t('cal.tomorrow') });
    days.set(k, [...(days.get(k) ?? []), e]);
  }
  const held = list.filter((e) => e.my_rsvp !== 'waitlist');   // a waitlist place is not a seat: it neither clashes nor goes into "add all"
  const clashes = clashingIds(held);
  return (
    <Page title={t('cal.title')} subtitle={t('cal.sub')}
      action={held.length ? <Button size="sm" icon={<CalendarPlus className="h-4 w-4" aria-hidden />} onClick={() => void download(icsName('vybes-lynk-events'), icsFile(eventsToIcs(held, new Date(), t('ics.alarm'))))}>{t('cal.addAll')}</Button> : undefined}>
      {ev.error ? <ErrorState message={ev.error} onRetry={ev.reload} /> : ev.loading && !ev.data ? <Spinner /> :
        list.length === 0 ? <EmptyState title={t('cal.empty')}>{t('cal.emptyHint')} <Link to="/events" className="font-bold text-accent hover:underline">{t('cal.browse')}</Link></EmptyState> : (
          <div className="space-y-5" data-testid="calendar">
            {[...days.entries()].map(([day, items]) => (
              <section key={day} aria-label={day}>
                <h2 className="mb-2 px-1 text-[0.8125rem] font-semibold uppercase tracking-wide text-muted">{day}</h2>
                <ul className="space-y-2">
                  {items.map((e) => (
                    <li key={e.id} className="card flex items-center"><Link to={`/events/${e.id}`} className="flex min-w-0 flex-1 items-center gap-3 p-4">
                      <span className="w-16 shrink-0 text-sm font-bold text-accent">{new Date(e.starts_at).toLocaleTimeString(dateLocale(lang)[0], { hour: 'numeric', minute: '2-digit' })}</span>
                      <span className="min-w-0 flex-1"><b className="block truncate">{e.title}</b><span className="text-sm text-muted">{e.venue}</span>{e.my_rsvp && <Chip tone={e.my_rsvp === 'going' ? 'accent' : 'default'} className="ml-2 align-middle">{t(e.my_rsvp === 'going' ? 'ep.going' : e.my_rsvp === 'waitlist' ? 'ci.wait' : 'bg.interested')}</Chip>}{clashes.has(e.id) && <span data-testid="clash" className="block text-[0.8125rem] font-semibold text-danger">{t('cal.clash')}</span>}</span>
                    </Link>{e.my_rsvp !== 'waitlist' && <button type="button" aria-label={t('cal.addOne').replace('{t}', () => e.title)} onClick={() => void download(icsName(e.title), icsFile(eventsToIcs([e], new Date(), t('ics.alarm'))))} className="mr-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-accent"><CalendarPlus className="h-5 w-5" aria-hidden /></button>}</li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
    </Page>
  );
}
