import { useT } from '../hooks/useT';
import { matchBreakdown, matchPercent } from '../lib/match';
import type { Suggestion } from '../lib/types';
import { Modal } from './ui/Modal';

/** Itemised "why this match?": every row is something both people can already see on each other's profile. No USN, email or phone. */
export function MatchSheet({ s, myYear, open, onClose }: { s: Suggestion; myYear?: number | null; open: boolean; onClose: () => void }) {
  const { t } = useT();
  const parts = matchBreakdown(s, myYear, t);
  const pct = matchPercent(s.score);
  return (
    <Modal open={open} onClose={onClose} title={t('ms.title').replace('{name}', () => s.full_name.split(' ')[0]!)} variant="sheet">
      {pct != null && <p className="mb-3 text-[0.9375rem] text-muted">{t('ms.built').replace('{n}', String(pct))}</p>}
      <ul className="space-y-3" data-testid="match-parts">
        {parts.map((p) => (
          <li key={p.key}>
            <div className="flex items-baseline justify-between gap-3 text-[0.9375rem]">
              <span className="font-semibold">{p.label}</span>
              <span className="text-[0.8125rem] text-muted">+{p.points}</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-accent/10" role="presentation"><div className="h-full rounded-full bg-grad" style={{ width: `${Math.round((p.points / p.max) * 100)}%` }} /></div>
            <p className="mt-1 text-[0.8125rem] text-muted">{p.detail}</p>
          </li>
        ))}
        {parts.length === 0 && <li className="text-[0.9375rem] text-muted">{t('ms.empty')}</li>}
      </ul>
      <p className="mt-4 text-[0.8125rem] text-muted">{t('ms.private')}</p>
    </Modal>
  );
}
