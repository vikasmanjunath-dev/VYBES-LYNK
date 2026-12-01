import { ArrowLeft, IdCard, Lock, Mail, MessageCircle, Phone } from 'lucide-react';
import { profileMatchPercent, sharedWithMe } from '../lib/match';
import { VerifyMark } from '../components/VerifyMark';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { Page } from '../components/layout/Page';
import { metaLine, TagRow } from '../components/PersonCard';
import { RelationActions } from '../components/RelationActions';
import { SafetyActions } from '../components/SafetyActions';
import { Avatar } from '../components/ui/Avatar';
import { Button } from '../components/ui/Button';
import { EmptyState, ErrorState, Spinner } from '../components/ui/Feedback';
import { useAuth } from '../context/AuthContext';
import { useSocial } from '../context/SocialContext';
import { useAsync } from '../hooks/useAsync';
import { VibeArchetype } from '../components/VibeArchetype';
import { useT } from '../hooks/useT';
import { api } from '../lib/api';
import { mutualText, profileBadges } from '../lib/trust';
import { Chip } from '../components/ui/Chip';

export default function PersonPage() {
  const { id = '' } = useParams();
  const { t } = useT();
  const nav = useNavigate();
  const { userId, profile: me } = useAuth();
  const social = useSocial();
  const rel = social.relation(id);
  const connectedKey = rel.kind === 'connected' ? rel.connection.id : 'no';

  const person = useAsync(() => api.profiles.get(id), [id]);
  const mutuals = useAsync(() => (id && id !== userId ? api.profiles.mutuals(id) : Promise.resolve({ total: 0, people: [] })), [id, userId, connectedKey]);
  const archetype = useAsync(() => (id ? api.vibeResult.of(id).catch(() => null) : Promise.resolve(null)), [id]);
  const contacts = useAsync(async () => (connectedKey === 'no' ? null : api.connections.contacts(id)), [id, connectedKey]);

  if (id === userId) return <Navigate to="/profile" replace />;
  const p = person.data;
  const matchPct = p ? profileMatchPercent(me, p) : null;
  const common = p ? sharedWithMe(me, p, t) : null;

  return (
    <Page title={t('pp.title')} action={<Link to="/find" className="hit44 inline-flex"><Button size="sm" variant="ghost" icon={<ArrowLeft className="h-4 w-4" aria-hidden />}>{t('sf.back')}</Button></Link>}>
      {person.error ? <ErrorState message={person.error} onRetry={person.reload} /> :
        person.loading && !p ? <Spinner /> :
        !p ? <EmptyState title={t('pp.gone')}>{t('pp.goneH')}</EmptyState> : (
          <article className="card space-y-4 p-5" aria-label={p.full_name}>
            <div className="flex items-center gap-4">
              <Avatar name={p.full_name} id={p.id} url={p.avatar_url} size="xl" />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h2 className="min-w-0 truncate text-2xl font-bold" data-testid="person-name">{p.full_name}</h2>
                  <VerifyMark id={p.id} className="[&>svg]:h-5 [&>svg]:w-5" />
                </div>
                <p className="text-sm text-muted">{metaLine(p, t)}{p.age != null ? ` · ${p.age}` : ''}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5" data-testid="badges">{profileBadges(p).map((b) => <Chip key={b}>{b}</Chip>)}</div>
            {matchPct != null && <p className="text-[0.9375rem] font-bold text-accent" data-testid="match-pct">{t('pp.match').replace('{n}', String(matchPct))}{common ? <span className="font-medium text-muted"> · {common}</span> : null}</p>}
            {mutuals.data && mutualText(mutuals.data) && <p className="text-[0.9375rem] font-medium text-accent" data-testid="mutuals">{mutualText(mutuals.data)}</p>}
            <VibeArchetype result={archetype.data} />
            {p.bio && <p className="text-[0.9375rem]">{p.bio}</p>}
            <TagRow interests={p.interests} vibes={p.vibes} max={20} />
            <div className="flex flex-wrap items-center justify-between gap-2 border-t-[0.5px] border-line pt-4">
              <div className="flex flex-wrap items-center gap-2">
                <RelationActions person={p} allowUnconnect />
                {rel.kind === 'connected' && (
                  <Link to={`/chat/${p.id}`} className="inline-flex min-h-11 items-center"><Button variant="primary" size="sm" icon={<MessageCircle className="h-4 w-4" aria-hidden />}>{t('pp.message')}</Button></Link>
                )}
              </div>
              <SafetyActions person={p} onBlocked={() => nav('/find', { replace: true })} />
            </div>

            <div className="rounded-[14px] bg-[rgb(var(--fill)/.14)] p-3.5" data-testid="contacts">
              <p className="mb-2 flex items-center gap-2 text-sm font-bold"><Lock className="h-4 w-4 text-accent" aria-hidden /> {t('pp.contacts')}</p>
              {rel.kind !== 'connected' ? (
                <p className="text-sm text-muted">{t('pp.onlyAfter').replace('{name}', p.full_name.split(' ')[0]!)}</p>
              ) : contacts.loading && !contacts.data ? <Spinner label={t('pp.loading')} /> :
                contacts.data && Object.keys(contacts.data).length > 0 ? (
                  <ul className="space-y-1.5 text-sm">
                    {contacts.data.email && <li className="flex items-center gap-2"><Mail className="h-4 w-4 text-muted" aria-hidden /> <a className="inline-flex min-h-11 items-center font-semibold text-accent hover:underline" href={`mailto:${contacts.data.email}`}>{contacts.data.email}</a></li>}
                    {contacts.data.phone && <li className="flex items-center gap-2"><Phone className="h-4 w-4 text-muted" aria-hidden /> <a className="inline-flex min-h-11 items-center font-semibold text-accent hover:underline" href={`tel:${contacts.data.phone}`}>{contacts.data.phone}</a></li>}
                    {contacts.data.usn && <li className="flex items-center gap-2"><IdCard className="h-4 w-4 text-muted" aria-hidden /> <span className="font-semibold">{contacts.data.usn}</span></li>}
                  </ul>
                ) : <p className="text-sm text-muted">{t('pp.none').replace('{name}', p.full_name.split(' ')[0]!)}</p>}
            </div>
          </article>
        )}
    </Page>
  );
}
