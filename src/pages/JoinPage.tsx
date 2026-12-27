import { Copy, Printer } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { Button, ButtonLink } from '../components/ui/Button';
import { ShareLink } from '../components/ShareLink';
import { useT } from '../hooks/useT';
import { CAMPUS } from '../config/campus';
import { joinUrl } from '../lib/invite';
import { appOrigin, isNative } from '../lib/native';

const QrCode = lazy(() => import('../components/QrCode'));

/** Public poster page: scan to open sign-up. Print it for orientation day. The code holds the app address only, no tracking id. */
export default function JoinPage() {
  const url = joinUrl(appOrigin());
  const { t } = useT();
  const [copied, setCopied] = useState(false);
  async function copy() {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* the link is shown below to copy by hand */ }
  }
  return (
    <main className="mx-auto flex min-h-full max-w-md flex-col items-center gap-5 px-6 py-10 text-center print:py-4" data-testid="join-page">
      <h1 className="text-3xl font-bold tracking-tight">{t('jn.title').replace('{c}', CAMPUS.name)}</h1>
      <p className="text-[1.0625rem] text-muted">{t('jn.sub')}</p>
      <div className="rounded-3xl bg-white p-3 shadow-card">
        <Suspense fallback={<div role="status" aria-label={t('jn.loading')} className="h-60 w-60" />}>
          <QrCode value={url} size={240} label={t('jn.qr').replace('{u}', url)} />
        </Suspense>
      </div>
      <p className="break-all text-[0.9375rem] font-semibold" data-testid="join-url">{url}</p>
      <ol className="space-y-1 text-left text-[0.9375rem] text-muted">
        <li>{t('jn.s1')}</li>
        <li>{t('jn.s2')}</li>
        <li>{t('jn.s3')}</li>
      </ol>
      <div className="flex flex-wrap justify-center gap-2 print:hidden">
        <Button icon={<Copy className="h-4 w-4" aria-hidden />} onClick={() => void copy()}>{t(copied ? 'share.copied' : 'jn.copy')}</Button>
        {!isNative && <Button icon={<Printer className="h-4 w-4" aria-hidden />} onClick={() => window.print()}>{t('jn.print')}</Button>}
        {isNative && <ShareLink title={t('jn.title').replace('{c}', CAMPUS.name)} url={url} />}
        <ButtonLink to="/signup" variant="primary">{t('su.signup')}</ButtonLink>
      </div>
    </main>
  );
}
