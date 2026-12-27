import { shareOrCopy } from '../lib/share';
import { QrCode as QrIcon, Share2 } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { Modal } from './ui/Modal';
import { useToast } from '../context/ToastContext';
import { useT } from '../hooks/useT';
import { Button } from './ui/Button';
import { appOrigin } from '../lib/native';

const QrCode = lazy(() => import('./QrCode'));

/** Share this page: the phone's share sheet, or copy the link. The link only opens for signed-in students of the campus. */
export function ShareLink({ title, url: given, label, qr }: { title: string; url?: string; label?: string; qr?: boolean }) {
  const [showQr, setShowQr] = useState(false);
  const link = () => given ?? appOrigin() + window.location.pathname;   // never the query: it can carry a check-in code
  const { t } = useT();
  const { toast } = useToast();
  async function share() {
    const url = link();
    const r = await shareOrCopy({ title, text: title, url }, url);   // some chat apps drop the title and keep the text
    if (r === 'copied') toast({ title: t('share.copied'), tone: 'success' });
    else if (r === 'failed') toast({ title: t('sc.noCopy'), tone: 'error' });
  }
  const button = <Button size="sm" variant="ghost" className="!min-h-11" icon={<Share2 className="h-4 w-4" aria-hidden />} onClick={() => void share()}>{label ?? t('share.link')}</Button>;
  if (!qr) return button;
  return (
    <>
      {button}
      <Button size="sm" variant="ghost" className="!min-h-11" icon={<QrIcon className="h-4 w-4" aria-hidden />} onClick={() => setShowQr(true)}>{t('share.qr')}</Button>
      <Modal open={showQr} onClose={() => setShowQr(false)} title={title}>
        <div className="flex justify-center"><Suspense fallback={null}>{showQr && <QrCode value={link()} label={link()} />}</Suspense></div>
      </Modal>
    </>
  );
}
