import { Share2 } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { useT } from '../hooks/useT';
import { friendlyMessage } from '../lib/errors';
import { Button } from './ui/Button';

/** Share this page: the phone's share sheet, or copy the link. The link only opens for signed-in students of the campus. */
export function ShareLink({ title, url: given, label }: { title: string; url?: string; label?: string }) {
  const { t } = useT();
  const { toast } = useToast();
  async function share() {
    const url = given ?? window.location.origin + window.location.pathname;   // never the query: it can carry a check-in code
    try {
      if (navigator.share) { await navigator.share({ title, url }); return; }
      await navigator.clipboard.writeText(url);
      toast({ title: t('share.copied'), tone: 'success' });
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') toast({ title: friendlyMessage(e), tone: 'error' });
    }
  }
  return <Button size="sm" variant="ghost" className="!min-h-11" icon={<Share2 className="h-4 w-4" aria-hidden />} onClick={() => void share()}>{label ?? t('share.link')}</Button>;
}
