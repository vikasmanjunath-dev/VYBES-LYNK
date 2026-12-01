import { useT } from '../hooks/useT';
import { friendlyMessage } from '../lib/errors';
import { useToast } from '../context/ToastContext';
import { Button } from './ui/Button';

/** Loads the previous page and keeps the messages you were looking at where they are. */
export function EarlierButton({ show, busy, load, scroller }: { show: boolean; busy: boolean; load: () => Promise<void>; scroller: React.RefObject<HTMLDivElement | null> }) {
  const { t } = useT();
  const { toast } = useToast();
  if (!show) return null;
  async function go() {
    const el = scroller.current;
    const from = el ? el.scrollHeight - el.scrollTop : 0;
    try {
      await load();
      requestAnimationFrame(() => { if (el) el.scrollTop = el.scrollHeight - from; });
    } catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); }
  }
  return <div className="mb-2 flex justify-center"><Button size="sm" variant="ghost" className="!min-h-11" loading={busy} onClick={() => void go()}>{t('chat.earlier')}</Button></div>;
}
