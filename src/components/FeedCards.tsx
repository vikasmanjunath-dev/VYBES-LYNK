import { Flag, Heart, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useT } from '../hooks/useT';
import { MOOD_BG, percentages, timeLeft } from '../lib/feed';
import { enter, m } from '../lib/motion';
import type { FeedPost } from '../lib/types';
import { MenuItem, MoreMenu } from './SafetyActions';
import { Avatar } from './ui/Avatar';
import { Button } from './ui/Button';
import { Chip } from './ui/Chip';

/** The library's "5h left" in the chosen language. */
function useTimeLeft() {
  const { t } = useT();
  return (at: string) => {
    const [, n, unit] = /^(\d+)([mhd])/.exec(timeLeft(at)) ?? [];
    return n ? t(unit === 'm' ? 'fd.leftM' : unit === 'h' ? 'fd.leftH' : 'fd.leftD').replace('{n}', n) : t('fd.ended');
  };
}

export interface FeedActions {
  onHeart(p: FeedPost): void; onVote(p: FeedPost, option: number): void; onReport(p: FeedPost): void; onRemove(p: FeedPost): void;
}

function Menu({ p, a, noun }: { p: FeedPost; a: FeedActions; noun: 'story' | 'poll' | 'confession' }) {
  const { t } = useT();
  return (
    <MoreMenu label={t(`fd.menu.${noun}`)}>
      {p.is_mine
        ? <MenuItem danger icon={<Trash2 className="h-[18px] w-[18px]" aria-hidden />} onSelect={() => a.onRemove(p)}>{t(`fd.del.${noun}`)}</MenuItem>
        : <MenuItem icon={<Flag className="h-[18px] w-[18px]" aria-hidden />} onSelect={() => a.onReport(p)}>{t(`fd.rep.${noun}`)}</MenuItem>}
    </MoreMenu>
  );
}

function HeartButton({ p, a }: { p: FeedPost; a: FeedActions }) {
  const { t } = useT();
  if (p.is_mine || p.status !== 'active') return <span className="text-sm text-muted" data-testid="hearts">{p.hearts} {p.hearts === 1 ? t('fd.heart1') : t('fd.heartN')}</span>;
  return (
    <Button size="sm" variant={p.hearted ? 'primary' : 'secondary'} aria-pressed={p.hearted} onClick={() => a.onHeart(p)} data-testid="heart"
      icon={<Heart className="h-4 w-4" fill={p.hearted ? 'currentColor' : 'none'} aria-hidden />}>{p.hearts}<span className="sr-only"> {p.hearted ? t('fd.heartRm') : t('fd.heartAdd')}</span></Button>
  );
}

function Author({ p }: { p: FeedPost }) {
  const { t } = useT();
  if (!p.author_id || !p.author_name) return null;
  return (
    <Link to={p.is_mine ? '/profile' : `/u/${p.author_id}`} className="flex min-h-[44px] min-w-0 items-center gap-2 hover:underline">
      <Avatar name={p.author_name} id={p.author_id} url={p.author_avatar} size="sm" />
      <span className="truncate text-[0.9375rem] font-semibold">{p.is_mine ? t('fd.you') : p.author_name}</span>
      {p.author_branch && <span className="shrink-0 text-[0.8125rem] text-muted">{p.author_branch} · Y{p.author_year}</span>}
    </Link>
  );
}

/** A text story on a colour: 24 hours, then gone. */
export function StoryCard({ p, a, index = 0 }: { p: FeedPost; a: FeedActions; index?: number }) {
  const { t } = useT();
  const left = useTimeLeft();
  return (
    <m.article {...enter(index)} className="card space-y-3 overflow-hidden p-0" data-testid="feed-card" aria-label={t('fd.storyBy').replace('{name}', p.author_name ?? t('fd.student'))}>
      <div className="px-5 py-8 text-center" style={{ background: MOOD_BG[p.mood ?? 'slate'] }}>
        <p className="whitespace-pre-line text-[1.25rem] font-bold leading-snug text-white">{p.body}</p>
      </div>
      <div className="flex items-center justify-between gap-3 px-4 pb-3">
        <div className="min-w-0"><Author p={p} /><p className="text-[0.8125rem] text-muted">{left(p.expires_at)}</p></div>
        <div className="flex shrink-0 items-center gap-1"><HeartButton p={p} a={a} /><Menu p={p} a={a} noun="story" /></div>
      </div>
    </m.article>
  );
}

/** A poll: vote once, then see how everyone voted. */
export function PollCard({ p, a, index = 0 }: { p: FeedPost; a: FeedActions; index?: number }) {
  const { t } = useT();
  const left = useTimeLeft();
  const opts = p.options ?? [];
  const ended = Date.parse(p.expires_at) <= Date.now();
  const canVote = !p.is_mine && p.my_vote == null && !ended && p.status === 'active';
  const pct = p.counts ? percentages(p.counts) : null;
  const total = p.counts?.reduce((x, y) => x + y, 0) ?? 0;
  return (
    <m.article {...enter(index)} className="card space-y-3 p-4" data-testid="feed-card" aria-label={t('fd.pollOf').replace('{q}', p.body)}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-[1.0625rem] font-semibold leading-snug">{p.body}</h3>
        <Menu p={p} a={a} noun="poll" />
      </div>
      <ul className="space-y-2">
        {opts.map((o, i) => (
          <li key={i}>
            {canVote ? (
              <Button full variant="secondary" onClick={() => a.onVote(p, i)} data-testid="poll-option">{o}</Button>
            ) : (
              <div className={`relative overflow-hidden rounded-[12px] border p-3 text-sm ${p.my_vote === i ? 'border-accent' : 'border-[rgb(var(--fill)/0.2)]'}`} data-testid="poll-result">
                {pct && <span aria-hidden className="absolute inset-y-0 left-0 bg-accent/15" style={{ width: `${pct[i]}%` }} />}
                <span className="relative flex items-center justify-between gap-3"><span className="font-semibold">{o}{p.my_vote === i ? t('fd.myVote') : ''}</span>{pct && <span>{pct[i]}%</span>}</span>
              </div>
            )}
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between gap-3 text-[0.8125rem] text-muted">
        <Author p={p} />
        <span data-testid="poll-meta">{p.counts ? `${total} ${total === 1 ? t('fd.vote1') : t('fd.voteN')} · ` : ''}{left(p.expires_at)}</span>
      </div>
    </m.article>
  );
}

/** An anonymous confession. Mine show their review status to me only. */
export function ConfessionCard({ p, a, index = 0 }: { p: FeedPost; a: FeedActions; index?: number }) {
  const { t } = useT();
  const left = useTimeLeft();
  return (
    <m.article {...enter(index)} className="card space-y-3 p-4" data-testid="feed-card" aria-label={t('fd.anonC')}>
      <div className="flex items-center justify-between gap-2">
        <Chip tone="accent">{t('fd.anon')}</Chip>
        <div className="flex items-center gap-2">{(p.status === 'pending' || p.status === 'rejected') && <Chip>{t(`fd.${p.status}`)}</Chip>}<Menu p={p} a={a} noun="confession" /></div>
      </div>
      <p className="whitespace-pre-line text-[1rem] leading-relaxed">{p.body}</p>
      <div className="flex items-center justify-between text-[0.8125rem] text-muted">
        <span>{p.status === 'active' ? left(p.expires_at) : ''}</span>
        {p.status === 'active' && <HeartButton p={p} a={a} />}
      </div>
    </m.article>
  );
}
