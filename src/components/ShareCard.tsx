import { Download, Link2, Share2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CAMPUS } from '../config/campus';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useAsync } from '../hooks/useAsync';
import { useT } from '../hooks/useT';
import { api } from '../lib/api';
import { qrMatrix } from '../lib/qr';
import { cardFileName, cardModel, drawCard } from '../lib/shareCard';
import { Button } from './ui/Button';
import { ErrorState } from './ui/Feedback';
import { Toggle } from './ui/Toggle';
import { appOrigin, isNative } from '../lib/native';
import { nativeShare } from '../lib/nativeShare';
import { useDownload } from '../hooks/useDownload';

/** Profile > Share my card: a picture of your profile with a QR code, made on this phone. Only the parts you switch on are drawn. */
export function ShareCard() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const { t } = useT();
  const vibe = useAsync(() => api.vibeResult.mine(), []);
  const ver = useAsync(() => api.verification.mine(), []);
  const [showVibe, setShowVibe] = useState(true);
  const [showInterests, setShowInterests] = useState(true);
  const canvas = useRef<HTMLCanvasElement>(null);

  const model = useMemo(() => profile ? cardModel(profile, vibe.data ?? null, { showVibe, showInterests },
    { origin: appOrigin(), campus: CAMPUS.name, verified: !!ver.data && ver.data.verification !== 'none' }) : null, [profile, vibe.data, ver.data, showVibe, showInterests]);
  const qr = useMemo(() => model ? qrMatrix(model.url) : null, [model]);
  useEffect(() => { if (canvas.current && model && qr) drawCard(canvas.current, model, qr); }, [model, qr]);
  const download = useDownload();
  if (!profile || !model) return null;

  const toBlob = () => new Promise<Blob | null>((res) => canvas.current ? canvas.current.toBlob((b) => res(b), 'image/png') : res(null));
  async function save() {
    const b = await toBlob();
    if (!b) { toast({ title: t('sc.noPic'), tone: 'error' }); return; }
    if (await download(cardFileName(model!.name), b) === 'saved') toast({ title: t('sc.saved'), tone: 'success' });
  }
  async function share() {
    const b = await toBlob();
    if (!b) { toast({ title: t('sc.noPic'), tone: 'error' }); return; }
    const file = new File([b], cardFileName(model!.name), { type: 'image/png' });
    const text = t('sc.shareText').replace('{url}', () => model!.url);
    if (isNative) {
      if (await nativeShare({ text }, { name: file.name, blob: b }) === 'failed') toast({ title: t('sc.noShare'), tone: 'info' });
      return;
    }
    try {
      if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text }); return; }
      if (await download(cardFileName(model!.name), b) === 'saved') toast({ title: t('sc.savedGallery'), tone: 'success' });
    } catch (e) { if ((e as { name?: string }).name !== 'AbortError') toast({ title: t('sc.noShare'), tone: 'info' }); }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(model!.url); toast({ title: t('sc.copied'), tone: 'success' }); }
    catch { toast({ title: t('sc.noCopy'), tone: 'info' }); }
  }

  return (
    <div className="card space-y-3 p-4" data-testid="share-card">
      <p className="text-sm text-muted">{t('sc.intro')}</p>
      {(vibe.error || ver.error) && <ErrorState message={t('sc.partial')} onRetry={() => { vibe.reload(); ver.reload(); }} />}
      <div className="flex flex-wrap gap-4">
        <div className="flex items-center gap-2 text-sm font-semibold"><Toggle label={t('sc.vibe')} checked={showVibe} onChange={setShowVibe} /><span aria-hidden>{t('sc.vibe')}</span></div>
        <div className="flex items-center gap-2 text-sm font-semibold"><Toggle label={t('sc.interests')} checked={showInterests} onChange={setShowInterests} /><span aria-hidden>{t('sc.interests')}</span></div>
      </div>
      <canvas ref={canvas} role="img" aria-label={t('sc.alt').replace('{x}', () => `${model.name}, ${model.line}${model.archetype ? `, ${model.archetype}` : ''}`)}
        className="mx-auto block w-full max-w-[320px] rounded-2xl shadow-md" style={{ aspectRatio: '1080 / 1350' }} data-testid="card-canvas" />
      <div className="flex flex-wrap gap-2">
        <Button icon={<Download className="h-4 w-4" aria-hidden />} onClick={() => void save()}>{t('sc.save')}</Button>
        <Button icon={<Share2 className="h-4 w-4" aria-hidden />} onClick={() => void share()}>{t('sc.share')}</Button>
        <Button icon={<Link2 className="h-4 w-4" aria-hidden />} onClick={() => void copy()}>{t('sc.copy')}</Button>
      </div>
    </div>
  );
}
