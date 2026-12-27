import { shareOrCopy } from '../lib/share';
import { Share2 } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { useT } from '../hooks/useT';
import { Button } from './ui/Button';
import { appOrigin } from '../lib/native';

/** Share this page: the phone's share sheet, or copy the link. The link only opens for signed-in students of the campus. */
export function ShareLink({ title, url: given, label }: { title: string; url?: string; label?: string }) {
  const { t } = useT();
  const { toast } = useToast();
  async function share() {
    const url = given ?? appOrigin() + window.location.pathname;   // never the query: it can carry a check-in code
    const r = await shareOrCopy({ title, text: title, url }, url);   // some chat apps drop the title and keep the text
    if (r === 'copied') toast({ title: t('share.copied'), tone: 'success' });
    else if (r === 'failed') toast({ title: t('sc.noCopy'), tone: 'error' });
  }
  return <Button size="sm" variant="ghost" className="!min-h-11" icon={<Share2 className="h-4 w-4" aria-hidden />} onClick={() => void share()}>{label ?? t('share.link')}</Button>;
}
