import { useT } from '../hooks/useT';
import { translate, type Key } from '../lib/i18n';
import { Link } from 'react-router-dom';
import { VerifyMark } from './VerifyMark';
import { useAuth } from '../context/AuthContext';
import { profileMatchPercent, sharedWithMe } from '../lib/match';
import { enter, m } from '../lib/motion';
import type { Profile } from '../lib/types';
import { RelationActions } from './RelationActions';
import { SafetyActions } from './SafetyActions';
import { Avatar } from './ui/Avatar';
import { Chip } from './ui/Chip';

export function metaLine(p: Pick<Profile, 'branch' | 'course' | 'year'>, t: (k: Key) => string = (k) => translate('en', k)): string {
  return `${p.branch} · ${p.course} · ${t('fi.yearN').replace('{n}', String(p.year))}`;
}

export function TagRow({ interests, vibes, max = 4, linkInterests }: { interests: string[]; vibes: string[]; max?: number; linkInterests?: boolean }) {
  const shownInterests = interests.slice(0, max);
  return (
    <div className="flex flex-wrap gap-1.5">
      {vibes.map((v) => <Chip key={v} tone="vibe">{v}</Chip>)}
      {shownInterests.map((i) => linkInterests
        ? <Link key={i} to={`/find?interest=${encodeURIComponent(i)}`} className="hit44 inline-flex"><Chip tone="accent">#{i}</Chip></Link>
        : <Chip key={i} tone="accent">#{i}</Chip>)}
      {interests.length > max && <Chip>+{interests.length - max}</Chip>}
    </div>
  );
}

/** Find-page card. Never shows USN, email or phone. */
export function PersonCard({ person, onBlocked, index = 0, preview }: { preview?: boolean; person: Profile; onBlocked?: () => void; index?: number }) {
  const { profile: me } = useAuth();
  const { t } = useT();
  const common = preview ? null : sharedWithMe(me, person, t);
  const pct = preview ? null : profileMatchPercent(me, person);
  return (
    <m.article {...enter(index)} className="card p-4" aria-label={person.full_name} data-testid="person-card">
      <div className="flex items-start gap-3">
        {/* decorative duplicate of the name link below: keep it out of the tab order and accessibility tree */}
        {preview ? <Avatar name={person.full_name} id={person.id} url={person.avatar_url} size="lg" /> : <Link to={`/u/${person.id}`} tabIndex={-1} aria-hidden>
          <Avatar name={person.full_name} id={person.id} url={person.avatar_url} size="lg" />
        </Link>}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            {preview ? <span className="min-w-0 truncate text-base font-bold">{person.full_name}</span> : <Link to={`/u/${person.id}`} className="-my-2.5 block min-w-0 truncate py-2.5 text-base font-bold hover:text-accent">{person.full_name}</Link>}
            <VerifyMark id={person.id} />
            {pct != null && <span className="ml-auto shrink-0 rounded-full bg-accent/10 px-2 py-0.5 text-[0.75rem] font-bold text-accent" data-testid="match-pct">{pct}%</span>}
          </div>
          <p className="text-[0.8125rem] text-muted">{metaLine(person, t)}{person.age != null ? ` · ${person.age}` : ''}</p>
          {person.bio && <p className="mt-1 line-clamp-2 text-sm text-ink/90">{person.bio}</p>}
        </div>
      </div>
      {(person.interests.length > 0 || person.vibes.length > 0) && <div className="mt-3"><TagRow interests={person.interests} vibes={person.vibes} /></div>}
      {common && <p className="mt-2 text-[0.8125rem] font-medium text-accent" data-testid="in-common">{common}</p>}
      {!preview && <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <RelationActions person={person} />
        <SafetyActions person={person} onBlocked={onBlocked} />
      </div>}
    </m.article>
  );
}
