import { Flag, LifeBuoy, MoreHorizontal, ShieldBan } from 'lucide-react';
import { useEffect, useLayoutEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useInRouterContext, useNavigate } from 'react-router-dom';
import { useSocial } from '../context/SocialContext';
import { useT } from '../hooks/useT';
import { useToast } from '../context/ToastContext';
import { REPORT_REASONS } from '../config/options';
import { api } from '../lib/api';
import { friendlyMessage } from '../lib/errors';
import type { Profile } from '../lib/types';
import { Button } from './ui/Button';
import { SelectField, TextAreaField } from './ui/Field';
import { Modal } from './ui/Modal';

/** Block + Report, available on every profile and card, behind one "More" button (each opens its own confirmation). */
export function SafetyActions({ person, onBlocked }: { person: Pick<Profile, 'id' | 'full_name'>; onBlocked?: () => void }) {
  const social = useSocial();
  const routed = useInRouterContext();
  const { t } = useT();
  const named = (k: 'safe.more' | 'safe.report' | 'safe.block' | 'safe.blockQ' | 'safe.blocked') => t(k).replace('{name}', person.full_name);
  const { toast } = useToast();
  const [dialog, setDialog] = useState<'block' | 'report' | null>(null);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState<string>(REPORT_REASONS[0]!.label);
  const [details, setDetails] = useState('');

  async function doBlock() {
    setBusy(true);
    try {
      await api.safety.block(person.id);
      await social.reload();
      setDialog(null);
      toast({ title: named('safe.blocked'), body: t('safe.blockedBody'), tone: 'success' });
      onBlocked?.();
    } catch (e) {
      toast({ title: friendlyMessage(e), tone: 'error' });
    } finally { setBusy(false); }
  }

  async function doReport() {
    setBusy(true);
    try {
      const category = REPORT_REASONS.find((r) => r.label === reason)?.category ?? 'other';
      await api.safety.report(person.id, details.trim() ? `${reason}: ${details.trim()}` : reason, category);
      setDialog(null);
      setDetails('');
      toast({ title: t('safe.sent'), body: t('safe.sentBody'), tone: 'success' });
    } catch (e) {
      toast({ title: friendlyMessage(e), tone: 'error' });
    } finally { setBusy(false); }
  }

  return (
    <>
      <MoreMenu label={named('safe.more')}>
        {routed && <SafetyHelp />}
        <MenuItem icon={<Flag className="h-[18px] w-[18px]" aria-hidden />} onSelect={() => setDialog('report')}>{named('safe.report')}</MenuItem>
        <MenuItem danger icon={<ShieldBan className="h-[18px] w-[18px]" aria-hidden />} onSelect={() => setDialog('block')}>{named('safe.block')}</MenuItem>
      </MoreMenu>

      <Modal open={dialog === 'block'} onClose={() => setDialog(null)} title={named('safe.blockQ')}>
        <p className="text-sm text-muted">
          {t('safe.blockText')}
        </p>
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button onClick={() => setDialog(null)}>{t('safe.cancel')}</Button>
          <Button variant="danger" loading={busy} onClick={doBlock} data-autofocus>{t('safe.blockBtn')}</Button>
        </div>
      </Modal>

      <Modal open={dialog === 'report'} onClose={() => setDialog(null)} title={named('safe.report')}>
        <div className="space-y-3">
          <SelectField label={t('safe.problem')} value={reason} onChange={(e) => setReason(e.target.value)}>
            {/* the value stays English: it is what moderators read */}
            {REPORT_REASONS.map((r, i) => <option key={r.label} value={r.label}>{t(`rr.${i as 0 | 1 | 2 | 3 | 4 | 5 | 6}`)}</option>)}
          </SelectField>
          <TextAreaField disabled={busy} label={t('safe.details')} maxLength={400} value={details} onChange={(e) => setDetails(e.target.value)} placeholder={t('safe.detailsPh')} />
          <p className="text-[0.8125rem] text-muted">{t('safe.private')}</p>
        </div>
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button onClick={() => setDialog(null)}>{t('safe.cancel')}</Button>
          <Button variant="primary" loading={busy} onClick={doReport}>{t('safe.send')}</Button>
        </div>
      </Modal>
    </>
  );
}

function SafetyHelp() {
  const go = useNavigate();
  const { t } = useT();
  return <MenuItem icon={<LifeBuoy className="h-[18px] w-[18px]" aria-hidden />} onSelect={() => go('/safety')}>{t('safe.help')}</MenuItem>;
}

/** A small, accessible overflow menu: 44 px trigger, 44 px rows, Esc / outside click / scroll close it and focus returns to the trigger. */
export function MoreMenu({ label, children }: { label: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const id = useId();

  const close = (refocus = true) => { setOpen(false); if (refocus) btn.current?.focus(); };
  useEffect(() => {
    if (!open) return;
    const r = btn.current!.getBoundingClientRect();
    const below = r.bottom + 8 + (menu.current?.childElementCount || 3) * 48 + 12 <= window.innerHeight;
    setPos({ top: below ? r.bottom + 6 : Math.max(8, r.top - 6 - (menu.current?.childElementCount || 3) * 48 - 12), right: Math.max(8, window.innerWidth - r.right) });
    const onDown = (e: PointerEvent) => { if (!menu.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) close(false); };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); close(); return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const items = Array.from(menu.current?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? []);
        const i = items.indexOf(document.activeElement as HTMLElement);
        items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
        e.preventDefault();
      }
      if (e.key === 'Tab') close(false);
    };
    const onMove = () => close(false);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('scroll', onMove, true);
    window.addEventListener('resize', onMove);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('scroll', onMove, true);
      window.removeEventListener('resize', onMove);
    };
  }, [open]);

  // with the commit that draws the menu: a late effect could pull focus back after an item was already chosen
  useLayoutEffect(() => { if (open && pos) menu.current?.querySelector<HTMLElement>('[role=menuitem]')?.focus(); }, [open, pos]);

  return (
    <>
      <button
        ref={btn} type="button" aria-label={label} aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined}
        onClick={() => setOpen((o) => !o)}
        className="hit44 grid h-9 w-9 place-items-center rounded-full text-muted transition-colors hover:bg-[rgb(var(--fill)/0.14)] active:bg-[rgb(var(--fill)/0.2)]"
      >
        <MoreHorizontal className="h-5 w-5" aria-hidden />
      </button>
      {open && pos && createPortal(
        <div
          ref={menu} id={id} role="menu" aria-label={label}
          style={{ position: 'fixed', top: pos.top, right: pos.right }}
          className="glass z-[2000] min-w-[13rem] rounded-2xl p-1 shadow-floating ring-1 ring-black/5"
          /* runs after the item's own handler and before the next render: a dialog it opens returns focus to the menu button */
          onClick={() => close()}
        >
          {children}
        </div>,
        document.body,
      )}
    </>
  );
}

export function MenuItem({ children, icon, danger, onSelect }: { children: React.ReactNode; icon: React.ReactNode; danger?: boolean; onSelect: () => void }) {
  return (
    <button
      type="button" role="menuitem" tabIndex={-1} onClick={onSelect}
      className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 text-left text-[0.9375rem] font-semibold transition-colors hover:bg-[rgb(var(--fill)/0.14)] focus-visible:bg-[rgb(var(--fill)/0.14)] ${danger ? 'text-danger' : 'text-ink'}`}
    >
      {icon}
      <span className="min-w-0 truncate">{children}</span>
    </button>
  );
}
