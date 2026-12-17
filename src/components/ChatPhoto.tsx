import { PHOTO_PLACEHOLDER } from '../lib/chatSearch';
import { ImagePlus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useToast } from '../context/ToastContext';
import { useT } from '../hooks/useT';
import { api } from '../lib/api';
import { friendlyMessage } from '../lib/errors';
import { prepareChatPhoto } from '../lib/image';
import { Button } from './ui/Button';
import { TextAreaField } from './ui/Field';
import { Modal } from './ui/Modal';

export { PHOTO_PLACEHOLDER };

function useMediaUrl(path: string, resolve: (p: string) => Promise<string | null> = (x) => api.media.url(x)): { url: string | null; failed: boolean } {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let off = false;
    setUrl(null); setFailed(false);
    void resolve(path).then((u) => { if (off) return; if (u) setUrl(u); else setFailed(true); }).catch(() => { if (!off) setFailed(true); });
    return () => { off = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);
  return { url, failed };
}

/** A photo inside a chat bubble. Tap to view it full size. */
export function ChatPhoto({ path, mine }: { path: string; mine: boolean }) {
  const { t } = useT();
  const { url, failed } = useMediaUrl(path);
  const [open, setOpen] = useState(false);
  if (failed) return <span className={`block py-1 text-sm ${mine ? 'text-white/85' : 'text-muted'}`}>{t('ph.gone')}</span>;
  if (!url) return <span className="block h-40 w-52 max-w-full animate-pulse rounded-xl bg-[rgb(var(--fill)/0.2)]" aria-label={t('ph.loading')} role="img" />;
  return (
    <>
      <span role="button" tabIndex={0} aria-label={t('ph.open')} onClick={(e) => { e.stopPropagation(); setOpen(true); }}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); setOpen(true); } }}
        className="block cursor-zoom-in">
        <img src={url} alt={t('ph.inChat')} loading="lazy" draggable={false} className="max-h-72 w-full max-w-[16rem] rounded-xl object-cover" />
      </span>
      <Modal open={open} onClose={() => setOpen(false)} title={t('ph.title')}>
        <img src={url} alt={t('ph.inChatFull')} className="mx-auto max-h-[70vh] w-auto max-w-full rounded-xl" />
      </Modal>
    </>
  );
}

/** A lost / found photo on a board card (private link, tap to enlarge). */
export function BoardPhoto({ path, alt }: { path: string; alt: string }) {
  const { t } = useT();
  const { url, failed } = useMediaUrl(path, (x) => api.boards.photoUrl(x));
  const [open, setOpen] = useState(false);
  if (failed) return null;
  if (!url) return <span className="block h-40 w-full animate-pulse rounded-xl bg-[rgb(var(--fill)/0.2)]" role="img" aria-label={t('ph.loading')} />;
  return (
    <>
      <button type="button" aria-label={t('ph.openX').replace('{x}', () => alt)} onClick={() => setOpen(true)} className="block w-full cursor-zoom-in overflow-hidden rounded-xl">
        <img src={url} alt={alt} loading="lazy" draggable={false} className="max-h-56 w-full object-cover" data-testid="board-photo" />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={t('ph.title')}>
        <img src={url} alt={t('ph.full').replace('{x}', () => alt)} className="mx-auto max-h-[70vh] w-auto max-w-full rounded-xl" />
      </Modal>
    </>
  );
}

/** Attach button + preview dialog. `onSend` receives a prepared JPEG (rotation fixed, metadata removed, at most 1280 px). */
export function PhotoSender({ onSend, label: givenLabel, title: givenTitle, note: givenNote, withCaption = true, confirmLabel: givenConfirm, trigger }: {
  onSend: (photo: Blob, caption: string) => Promise<void>; label?: string; title?: string; note?: string; withCaption?: boolean; confirmLabel?: string;
  /** Custom button instead of the round icon button. */
  trigger?: (open: () => void) => React.ReactNode;
}) {
  const { toast } = useToast();
  const { t } = useT();
  const label = givenLabel ?? t('ph.attach');
  const title = givenTitle ?? t('ph.sendQ');
  const note = givenNote ?? t('ph.note');
  const confirmLabel = givenConfirm ?? t('ph.send');
  const input = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!photo) { setPreview(null); return; }
    const u = URL.createObjectURL(photo);
    setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [photo]);

  async function pick(file: File | undefined) {
    if (!file) return;
    try { setPhoto(await prepareChatPhoto(file)); setCaption(''); }
    catch (e) { toast({ title: e instanceof Error ? e.message : t('ph.bad'), tone: 'error' }); }
    if (input.current) input.current.value = '';
  }
  async function send() {
    if (!photo) return;
    setBusy(true);
    try { await onSend(photo, caption.trim()); setPhoto(null); }
    catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); }
    finally { setBusy(false); }
  }

  return (
    <>
      <input ref={input} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => void pick(e.target.files?.[0])} data-testid="photo-input" />
      {trigger ? trigger(() => input.current?.click())
        : <Button type="button" variant="ghost" aria-label={label} className="!h-11 !w-11 !rounded-full !px-0" onClick={() => input.current?.click()} icon={<ImagePlus className="h-5 w-5" aria-hidden />} />}
      <Modal open={!!photo} onClose={() => !busy && setPhoto(null)} title={title}>
        {preview && <img src={preview} alt={t('ph.preview')} className="mx-auto max-h-[45vh] w-auto max-w-full rounded-xl" />}
        <p className="mt-2 text-[0.8125rem] text-muted">{note}</p>
        {withCaption && <TextAreaField label={t('ph.caption')} rows={2} maxLength={300} value={caption} onChange={(e) => setCaption(e.target.value)} />}
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" disabled={busy} onClick={() => setPhoto(null)}>{t('safe.cancel')}</Button>
          <Button loading={busy} onClick={() => void send()}>{confirmLabel}</Button>
        </div>
      </Modal>
    </>
  );
}
