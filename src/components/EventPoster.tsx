import { lazy, Suspense, useState } from 'react';
import { createPortal } from 'react-dom';
import { useT } from '../hooks/useT';
import { appOrigin } from '../lib/native';
import { Button } from './ui/Button';

const QrCode = lazy(() => import('./QrCode'));
/** The plain event address: never the check-in path. */
export const posterUrl = (id: string): string => `${appOrigin()}/events/${id}`;

/** A printable poster, for the host. */
export function EventPoster({ id, title, when, venue }: { id: string; title: string; when: string; venue: string }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="ghost" className="!min-h-11" onClick={() => setOpen(true)}>{t('ev.poster')}</Button>
      {open && createPortal(
        <div role="dialog" aria-modal="true" aria-label={t('ev.poster')} className="fixed inset-0 z-50 overflow-y-auto bg-white p-6 text-center text-black">
          <div className="vl-print mx-auto max-w-md space-y-4">
            <h2 className="text-largetitle">{title}</h2>
            <p className="text-title3">{when}</p>
            <p className="text-title3">{venue}</p>
            <div className="flex justify-center"><Suspense fallback={null}><QrCode value={posterUrl(id)} label={posterUrl(id)} /></Suspense></div>
            <p>{t('ev.posterScan')}</p>
          </div>
          <div className="mt-6 flex justify-center gap-2 print:hidden">
            <Button variant="primary" onClick={() => window.print()}>{t('ev.print')}</Button>
            <Button autoFocus onClick={() => setOpen(false)}>{t('ui.close')}</Button>
          </div>
        </div>, document.body)}
    </>
  );
}
