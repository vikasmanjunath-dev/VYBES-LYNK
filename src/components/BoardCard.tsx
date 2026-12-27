import { isToday } from '../lib/dayLabel';
import { Linkify } from '../lib/linkify';
import { ArrowBigUp, Flag, ImagePlus, MessageCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useT } from '../hooks/useT';
import { expiresToday, postFacts } from '../lib/boards';
import { enter, m } from '../lib/motion';
import type { BoardPost } from '../lib/types';
import { ShareLink } from './ShareLink';
import { appOrigin } from '../lib/native';
import { MenuItem, MoreMenu } from './SafetyActions';
import { Avatar } from './ui/Avatar';
import { Button } from './ui/Button';
import { Chip } from './ui/Chip';
import { BoardPhoto, PhotoSender } from './ChatPhoto';

/** A board post. Others contact the author through their profile (Connect); the author can close or reopen their own post. */
export function BoardCard({ post, index = 0, busy, onClose, onReport, photo, votes, onVote, onPhoto, onRemovePhoto, onAgain }: {
  onAgain?: () => void;
  post: BoardPost; index?: number; busy?: boolean; onClose?: (closed: boolean) => void; onReport?: () => void;
  /** Storage path of the lost / found photo, when there is one. */
  photo?: string;
  votes?: { votes: number; mine: boolean };
  onVote?: (on: boolean) => void;
  onPhoto?: (photo: Blob) => Promise<void>;
  onRemovePhoto?: () => void;
}) {
  const { t } = useT();
  const facts = postFacts(post);
  const kind = t(`bd.k.${post.kind}`);
  const daysLeft = Math.floor((new Date(post.expires_at).getTime() - Date.now()) / 86_400_000) || (isToday(post.expires_at) ? 0 : 1);
  const expiry = post.status === 'closed' ? t('bd.xClosed') : post.status === 'expired' || new Date(post.expires_at).getTime() <= Date.now() ? t('bd.xExpired')
    : daysLeft > 1 ? t('bd.xDays').replace('{n}', String(daysLeft)) : daysLeft === 1 ? t('bd.xDay') : t('bd.xToday');
  const live = post.status === 'open';
  return (
    <m.article {...enter(index)} className="card relative space-y-2 p-4" data-testid="board-card" aria-label={`${kind}: ${post.title}`}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-[1.0625rem] font-semibold leading-snug">{post.title}</h3>
        <div className="flex shrink-0 items-center gap-1">
          <Chip tone={live ? 'accent' : 'default'}>{kind}</Chip>
          {!post.is_mine && onReport && (
            <MoreMenu label={t('safe.more').replace('{name}', post.title)}>
              <MenuItem icon={<Flag className="h-[18px] w-[18px]" aria-hidden />} onSelect={onReport}>{t('bd.repT')}</MenuItem>
            </MoreMenu>
          )}
        </div>
      </div>
      {facts.length > 0 && <p className="text-[0.875rem] text-muted" data-testid="board-facts">{facts.join(' · ')}</p>}
      {photo && <BoardPhoto path={photo} alt={t('bd.photoAlt').replace('{t}', post.title)} />}
      {post.details && <p className="whitespace-pre-line text-[0.9375rem] leading-relaxed"><Linkify text={post.details} /></p>}
      {post.kind === 'notes' && votes && (
        post.is_mine || post.status !== 'open' || !onVote
          ? <p className="text-[0.875rem] font-semibold text-muted" data-testid="board-votes">{votes.votes} {votes.votes === 1 ? t('bd.vote1') : t('bd.voteN')}</p>
          : <Button size="sm" variant={votes.mine ? 'primary' : 'secondary'} aria-pressed={votes.mine}
              icon={<ArrowBigUp className="h-4 w-4" aria-hidden />} onClick={() => onVote(!votes.mine)} data-testid="board-vote">{t('bd.vote')} · {votes.votes}</Button>
      )}
      {post.is_mine && live && (post.kind === 'lost' || post.kind === 'found') && onPhoto && (
        <div className="flex items-center gap-2">
          <PhotoSender onSend={(b) => onPhoto(b)} withCaption={false} title={t('bd.addQ')} confirmLabel={t('bd.addPhoto')}
            note={t('bd.photoNote')}
            trigger={(open) => <Button size="sm" variant="secondary" icon={<ImagePlus className="h-4 w-4" aria-hidden />} onClick={open}>{photo ? t('bd.change') : t('bd.add')}</Button>} />
          {photo && onRemovePhoto && <Button size="sm" variant="ghost" onClick={onRemovePhoto}>{t('bd.rmPhoto')}</Button>}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        {post.is_mine ? (
          <span className={`text-[0.8125rem] ${expiresToday(post) ? 'font-semibold text-danger' : 'text-muted'}`} data-testid="board-expiry">{expiry}</span>
        ) : (
          <Link to={`/u/${post.author_id}`} className="flex min-h-[44px] min-w-0 items-center gap-2 text-[0.875rem] font-semibold text-accent">
            <Avatar name={post.author_name} id={post.author_id} url={post.author_avatar} size="sm" />
            <span className="min-w-0 truncate">{post.author_name}<span className="font-normal text-muted"> · {post.author_branch}, {t('find.s.year').replace('{n}', String(post.author_year)).toLowerCase()}</span></span>
          </Link>
        )}
        {post.is_mine && post.status === 'expired' && onAgain && <Button size="sm" variant="secondary" onClick={onAgain}>{t('again.btn')}</Button>}
        <ShareLink title={post.title} url={`${appOrigin()}/boards?q=${encodeURIComponent(post.title)}`} />
        {post.is_mine && onClose && (post.status === 'expired' ? null : (
          <Button size="sm" variant="secondary" loading={busy} onClick={() => onClose(live)}>{live ? t('bd.close') : t('bd.reopen')}</Button>
        ))}
        {!post.is_mine && <Link to={`/u/${post.author_id}`} className="inline-flex min-h-[44px] items-center gap-1 text-[0.8125rem] text-muted"><MessageCircle className="h-4 w-4" aria-hidden /> {t('bd.connect')}</Link>}
      </div>
    </m.article>
  );
}
