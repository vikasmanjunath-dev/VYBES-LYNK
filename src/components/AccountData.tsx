import { Download, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useToast } from '../context/ToastContext';
import { useT } from '../hooks/useT';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { eraseTools } from '../lib/tools/store';
import { clearDeviceTraces } from '../lib/deviceData';
import { friendlyMessage } from '../lib/errors';
import { Button } from './ui/Button';
import { TextField } from './ui/Field';
import { Modal } from './ui/Modal';
import { useDownload } from '../hooks/useDownload';

/** Download and delete: on the profile, and on the restricted screen, because a suspension does not take these rights away. */

export function ExportData() {
  const { t } = useT();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const download = useDownload();
  async function go() {
    setBusy(true);
    try {
      const data = await api.auth.exportMyData();
      await download('vybes-lynk-my-data.json', new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    } catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); }
    finally { setBusy(false); }
  }
  return <Button full icon={<Download className="h-4 w-4" aria-hidden />} loading={busy} onClick={go}>{t('pr.export')}</Button>;
}

export function DeleteAccount({ onDeleted }: { onDeleted: () => void }) {
  const { t } = useT();
  const { toast } = useToast();
  const { userId } = useAuth();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    // a deleted account leaves nothing behind on this device: drafts, filters, recent searches
    try { await api.auth.deleteAccount(); clearDeviceTraces(); if (userId) eraseTools(userId); onDeleted(); }
    catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); setBusy(false); }
  }
  return (
    <>
      <Button full variant="danger" icon={<Trash2 className="h-4 w-4" aria-hidden />} onClick={() => setOpen(true)}>{t('pr.delete')}</Button>
      <Modal open={open} onClose={() => setOpen(false)} title={t('pr.deleteQ')}>
        <p className="text-sm text-muted">{t('pr.deleteP')}</p>
        <div className="mt-3"><TextField label={t('pr.typeDelete')} value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" data-autofocus /></div>
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button onClick={() => setOpen(false)}>{t('bd.cancel')}</Button>
          <Button variant="danger" disabled={text.trim() !== 'DELETE'} loading={busy} onClick={go}>{t('pr.deleteAll')}</Button>
        </div>
      </Modal>
    </>
  );
}
