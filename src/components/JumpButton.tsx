import { ArrowDown } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useT } from '../hooks/useT';
import { countNewAfter } from '../lib/chatUnread';

/** Floating "Jump to latest" button of a chat, with a count of the messages that arrived while you were scrolled up. */
export function JumpButton({ rows, away, onJump, className }: { rows: { id: string; theirs: boolean }[]; away: boolean; onJump: () => void; className: string }) {
  const { t } = useT();
  const [seen, setSeen] = useState<string | null>(null);
  const last = rows[rows.length - 1]?.id ?? null;
  const known = rows.some((m) => m.id === seen);
  useEffect(() => { if (!away || !known) setSeen(last); }, [away, known, last]);
  if (!away) return null;
  const n = countNewAfter(rows, seen);
  const label = n > 0 ? `${t('chat.jump')} (${n})` : t('chat.jump');
  return (
    <button type="button" onClick={onJump} aria-label={label} title={label}
      className={`absolute grid h-11 w-11 place-items-center rounded-full bg-surface text-accent shadow-floating transition active:scale-90 ${className}`}>
      <ArrowDown className="h-5 w-5" aria-hidden />
      {n > 0 && <span aria-hidden data-testid="jump-count" className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-grad px-1 text-[0.6875rem] font-bold text-white">{n > 99 ? '99+' : n}</span>}
    </button>
  );
}
