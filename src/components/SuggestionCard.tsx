import { useT } from '../hooks/useT';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MatchSheet } from './MatchSheet';
import { VerifyMark } from './VerifyMark';
import { enter, m } from '../lib/motion';
import { matchPercent, reasonChips } from '../lib/match';
import type { Suggestion } from '../lib/types';
import { metaLine } from './PersonCard';
import { RelationActions } from './RelationActions';
import { SafetyActions } from './SafetyActions';
import { Avatar } from './ui/Avatar';
import { Button } from './ui/Button';
import { Chip } from './ui/Chip';

/** A suggested person with the reasons, so "why am I seeing this?" is always answered. Never shows USN, email or phone. */
export function SuggestionCard({ s, myBranch, myYear, index = 0, onDismiss, onBlocked }: { s: Suggestion; myBranch?: string; myYear?: number | null; index?: number; onDismiss: (id: string) => void; onBlocked?: () => void }) {
  const { t } = useT();
  const why = reasonChips(s, myBranch, t);
  const pct = matchPercent(s.score);
  const [explain, setExplain] = useState(false);
  return (
    <m.article {...enter(index)} className="card p-4" aria-label={t('sg.label').replace('{name}', () => s.full_name)} data-testid="suggestion-card">
      <div className="flex flex-wrap items-start gap-3">
        <Link to={`/u/${s.id}`} tabIndex={-1} aria-hidden><Avatar name={s.full_name} id={s.id} url={s.avatar_url} size="lg" /></Link>
        <div className="min-w-[9rem] flex-1">
          <div className="flex items-center gap-1.5">
            <Link to={`/u/${s.id}`} className="-my-2.5 block min-w-0 truncate py-2.5 text-base font-bold hover:text-accent">{s.full_name}</Link>
            <VerifyMark id={s.id} />
          </div>
          <p className="text-[0.8125rem] text-muted">{metaLine(s, t)}</p>
        </div>
        {pct != null && <span className="shrink-0 rounded-full bg-accent/10 px-2.5 py-1 text-[0.8125rem] font-bold text-accent" data-testid="match-pct" aria-label={t('sg.matchA').replace('{n}', String(pct))}>{t('sg.match').replace('{n}', String(pct))}</span>}
      </div>
      <ul className="mt-3 flex flex-wrap gap-1.5" aria-label={t('sg.whyList')}>
        {why.map((w) => <li key={w}><Chip tone="accent">{w}</Chip></li>)}
      </ul>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <RelationActions person={s} />
          <Button variant="ghost" size="sm" aria-label={t('sg.notNowA').replace('{name}', () => s.full_name)} onClick={() => onDismiss(s.id)}>{t('sg.notNow')}</Button>
          {pct != null && <Button variant="ghost" size="sm" aria-label={t('sg.whyA').replace('{name}', () => s.full_name)} onClick={() => setExplain(true)}>{t('sg.why')}</Button>}
        </div>
        <SafetyActions person={s} onBlocked={onBlocked} />
      </div>
    <MatchSheet s={s} myYear={myYear} open={explain} onClose={() => setExplain(false)} />
    </m.article>
  );
}
