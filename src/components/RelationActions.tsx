import { Check, UserCheck, UserMinus, UserPlus, X } from 'lucide-react';
import { useState } from 'react';
import { useSocial } from '../context/SocialContext';
import { useToast } from '../context/ToastContext';
import { useT } from '../hooks/useT';
import { friendlyMessage } from '../lib/errors';
import { allowedActions } from '../lib/requestMachine';
import type { Profile } from '../lib/types';
import { haptic } from '../lib/motion';
import { DrawCheck } from '../lib/motion';
import { Button } from './ui/Button';
import { Modal } from './ui/Modal';

interface Props {
  person: Pick<Profile, 'id' | 'full_name'>;
  sendLabel?: string;
  size?: 'sm' | 'md' | 'lg';
  /** Show the Unconnect option when connected (profile page). */
  allowUnconnect?: boolean;
  full?: boolean;
}

/** The one place that turns the request state machine into buttons. */
export function RelationActions({ person, sendLabel = 'Connect', size = 'md', allowUnconnect, full }: Props) {
  const social = useSocial();
  const { toast } = useToast();
  const { t } = useT();
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmUnconnect, setConfirmUnconnect] = useState(false);
  const rel = social.relation(person.id);
  const actions = allowedActions(rel);

  async function run(key: string, fn: () => Promise<void>, ok?: { title: string; body?: string }) {
    setBusy(key);
    try {
      await fn();
      if (ok) toast({ ...ok, tone: 'success' });
    } catch (e) {
      toast({ title: friendlyMessage(e), tone: 'error' });
    } finally {
      setBusy(null);
    }
  }

  const name = person.full_name;
  // function replacements keep a name containing "$&" literal
  const named = (k: 'ra.connectA' | 'ra.sendA' | 'ra.sentB' | 'ra.cancelA' | 'ra.acceptA' | 'ra.now' | 'ra.declineA' | 'ra.unQ') => t(k).replace('{name}', () => name);
  const connectStyle = sendLabel === 'Connect';
  if (rel.kind === 'self') return null;

  if (rel.kind === 'none') {
    return (
      <Button variant="primary" size={size} full={full} loading={busy === 'send'} icon={<UserPlus className="h-4 w-4" aria-hidden />}
        aria-label={named(connectStyle ? 'ra.connectA' : 'ra.sendA')}
        onClick={() => run('send', () => social.send(person.id), { title: t('ra.sent'), body: named('ra.sentB') })}>
        {t(connectStyle ? 'ra.connect' : 'ra.sendReq')}
      </Button>
    );
  }

  if (rel.kind === 'outgoing') {
    const cid = rel.connection.id;
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-ok/12 px-3.5 text-subhead font-semibold text-ok" data-testid="status-pending" role="status">
          <DrawCheck className="h-4 w-4" /> {t('ra.requested')}
        </span>
        <Button size="sm" variant="ghost" loading={busy === 'cancel'} aria-label={named('ra.cancelA')}
          onClick={() => run('cancel', () => social.cancel(cid), { title: t('ra.cancelled') })}>
          {t('ra.cancel')}
        </Button>
      </div>
    );
  }

  if (rel.kind === 'incoming') {
    const cid = rel.connection.id;
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="primary" size={size} loading={busy === 'accept'} icon={<Check className="h-4 w-4" aria-hidden />}
          aria-label={named('ra.acceptA')}
          onClick={() => { haptic(10); return run('accept', () => social.respond(cid, true), { title: named('ra.now') }); }}>
          {t('ra.accept')}
        </Button>
        <Button size={size} loading={busy === 'decline'} icon={<X className="h-4 w-4" aria-hidden />}
          aria-label={named('ra.declineA')}
          onClick={() => run('decline', () => social.respond(cid, false), { title: t('ra.declined') })}>
          {t('ra.decline')}
        </Button>
      </div>
    );
  }

  if (rel.kind === 'connected') {
    return (
      <>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ok/12 px-3.5 text-[0.9375rem] font-semibold text-ok" data-testid="status-connected">
            <UserCheck className="h-4 w-4" aria-hidden /> {t('ra.connected')}
          </span>
          {allowUnconnect && actions.includes('unconnect') && (
            <Button size="sm" variant="ghost" icon={<UserMinus className="h-4 w-4" aria-hidden />} onClick={() => setConfirmUnconnect(true)}>
              {t('ra.un')}
            </Button>
          )}
        </div>
        <Modal open={confirmUnconnect} onClose={() => setConfirmUnconnect(false)} title={named('ra.unQ')}>
          <p className="text-sm text-muted">{t('ra.unText')}</p>
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <Button onClick={() => setConfirmUnconnect(false)}>{t('ra.keep')}</Button>
            <Button variant="danger" loading={busy === 'unconnect'}
              onClick={() => run('unconnect', async () => { await social.unconnect(rel.connection.id); setConfirmUnconnect(false); }, { title: t('ra.unDone') })}>
              {t('ra.un')}
            </Button>
          </div>
        </Modal>
      </>
    );
  }

  // cooldown after a decline
  const hrs = Math.max(1, Math.ceil((rel.until - Date.now()) / 3600000));
  return (
    <Button size={size} full={full} disabled title={hrs === 1 ? t('ra.wait1') : t('ra.waitN').replace('{n}', String(hrs))}>
      {t('ra.later')}
    </Button>
  );
}
