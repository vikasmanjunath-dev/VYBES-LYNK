import { useT } from '../../hooks/useT';
import { animate, useDragControls, useMotionValue, type PanInfo } from 'framer-motion';
import { VerifyMark } from '../VerifyMark';
import { ExternalLink, X } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { m, SPRING_SHEET } from '../../lib/motion';
import type { ActivePerson } from '../../lib/types';
import { RelationActions } from '../RelationActions';
import { SafetyActions } from '../SafetyActions';
import { Avatar } from '../ui/Avatar';
import { Chip } from '../ui/Chip';
import { DETENTS, snapDetent, type Detent } from './sheet';

const useDesktop = () => {
  const q = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(min-width: 768px)') : null;
  const [v, setV] = useState(!!q?.matches);
  useEffect(() => {
    if (!q) return;
    const on = () => setV(q.matches);
    q.addEventListener('change', on);
    return () => q.removeEventListener('change', on);
  }, [q]);
  return v;
};

function Body({ person, isMe, onClose }: { person: ActivePerson; isMe: boolean; onClose: () => void }) {
  const { t } = useT();
  return (
    <>
      <div className="flex items-center gap-4">
        <Avatar name={person.full_name} id={person.id} url={person.avatar_url} size="lg" />
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <h2 className="min-w-0 truncate text-title2" data-testid="sheet-name">{person.full_name}{isMe && <span className="ml-2 text-subhead font-semibold text-accent">{t('ps.you')}</span>}</h2>
            <VerifyMark id={person.id} />
          </div>
          <p className="text-subhead text-muted">{[person.course, t('fi.yearN').replace('{n}', String(person.year)), person.branch].filter(Boolean).join(' · ')}</p>
        </div>
      </div>

      {person.vibes.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5" aria-label={t('ps.vibes')}>{person.vibes.map((v) => <Chip key={v} tone="vibe">{v}</Chip>)}</div>
      )}
      {person.interests.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5" aria-label={t('ps.interests')}>{person.interests.map((i) => <Chip key={i} tone="accent">#{i}</Chip>)}</div>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        {isMe ? (
          <p className="text-subhead font-semibold text-muted">{t('ps.self')}</p>
        ) : (
          <RelationActions person={person} sendLabel="Send Request" />
        )}
        <div className="flex items-center gap-1">
          {!isMe && <SafetyActions person={person} onBlocked={onClose} />}
          <Link to={isMe ? '/profile' : `/u/${person.id}`} className="hit44 inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-subhead font-semibold text-accent hover:bg-accent/10">
            <ExternalLink className="h-4 w-4" aria-hidden /> {isMe ? t('ts.edit') : t('ts.profile')}
          </Link>
        </div>
      </div>
    </>
  );
}

interface Props {
  person: ActivePerson;
  isMe: boolean;
  onClose: () => void;
  /** Reports the visible fraction of the sheet so map controls can sit above it. */
  onDetent?: (d: Detent | null) => void;
}

/**
 * Pin card. Phones: a draggable bottom sheet with 30 / 60 / 92 % detents, rubber-banding past the limits, velocity snapping
 * and close-below-20 %. Desktop: a 380 px floating card on the left. Never shows USN, email or phone.
 */
export function PersonSheet({ person, isMe, onClose, onDetent }: Props) {
  const { t } = useT();
  const desktop = useDesktop();
  if (desktop) {
    return (
      <section data-overlay="" role="region" aria-label={`${person.full_name} on the map`} data-testid="person-sheet"
        className="card pointer-events-auto absolute left-5 top-5 z-20 max-h-[calc(100%-40px)] w-[380px] animate-pop overflow-y-auto p-5 shadow-floating">
        <button type="button" onClick={onClose} aria-label={t('ps.close')} className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-[rgb(var(--fill)/0.16)] text-muted"><X className="h-4 w-4" aria-hidden /></button>
        <Body person={person} isMe={isMe} onClose={onClose} />
      </section>
    );
  }
  return <MobileSheet person={person} isMe={isMe} onClose={onClose} onDetent={onDetent} />;
}

function MobileSheet({ person, isMe, onClose, onDetent }: Props) {
  const { t } = useT();
  const host = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  const [detent, setDetent] = useState<Detent>(DETENTS[0]);
  const y = useMotionValue(10000);
  const controls = useDragControls();
  const top = DETENTS[2]; // the sheet element is 92 % tall; y shifts it down to the active detent
  const hidden = height * top;
  const yFor = (d: Detent) => height * (top - d);

  useLayoutEffect(() => {
    const parent = host.current?.parentElement;
    if (!parent) return;
    const measure = () => setHeight(parent.clientHeight);
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(parent);
    return () => ro?.disconnect();
  }, []);

  useEffect(() => { if (height) animate(y, yFor(detent), SPRING_SHEET); }, [height, detent]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { onDetent?.(detent); return () => onDetent?.(null); }, [detent, onDetent]);

  function end(_: PointerEvent, info: PanInfo) {
    const visible = (hidden - y.get()) / height;
    const next = snapDetent(visible, info.velocity.y, height);
    if (next === 'close') { void animate(y, hidden, { ...SPRING_SHEET }).then(onClose); return; }
    if (next === detent) void animate(y, yFor(next), SPRING_SHEET);
    else setDetent(next);
  }

  return (
    <div ref={host} data-overlay="" className="pointer-events-none absolute inset-0 z-20">
      {detent >= 0.6 && (
        <m.button type="button" aria-label={t('ps.collapse')} tabIndex={-1} onClick={() => setDetent(0.3)} className="pointer-events-auto absolute inset-0 bg-black/25"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} />
      )}
      <m.section
        role="region" aria-label={`${person.full_name} on the map`} data-testid="person-sheet" data-detent={detent}
        style={{ y, height: height ? height * top : '92%' }}
        drag="y" dragControls={controls} dragListener={false} dragMomentum={false}
        dragConstraints={{ top: 0, bottom: hidden || 0 }} dragElastic={{ top: 0.08, bottom: 0.2 }}
        onDragEnd={end}
        className="glass pointer-events-auto absolute inset-x-0 bottom-0 flex flex-col rounded-t-sheet shadow-sheet"
      >
        <div className="touch-none px-5 pb-1 pt-2" onPointerDown={(e) => controls.start(e)} data-testid="sheet-handle">
          <div aria-hidden className="mx-auto h-[5px] w-9 rounded-[3px] bg-[rgb(var(--fill)/0.45)]" />
          <button type="button" onPointerDown={(e) => e.stopPropagation()} onClick={onClose} aria-label={t('ps.close')} className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-[rgb(var(--fill)/0.16)] text-muted">
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5 pt-3">
          <Body person={person} isMe={isMe} onClose={onClose} />
        </div>
      </m.section>
    </div>
  );
}
