import { ImageIcon } from 'lucide-react';
import { useState } from 'react';
import { useModT } from '../hooks/useModT';
import { api } from '../lib/api';
import { Button } from './ui/Button';
import { Modal } from './ui/Modal';

/** The reported photos of one report, fetched only when the moderator asks to see them. */
export function ReportPhotos({ photos }: { photos: { path: string | null; note: string | null }[] }) {
  const { m } = useModT();
  const paths = photos.flatMap((p) => (p.path ? [p.path] : []));
  const expired = photos.length - paths.length;
  const notes = photos.flatMap((p, i) => (p.note ? [<p key={i} className="rounded-xl bg-[rgb(var(--fill)/0.12)] p-3 text-[0.9375rem]">{p.note}</p>] : []));
  if (expired > 0) notes.push(<p key="expired" className="text-sm text-muted">{expired === 1 ? m('phGone1') : m('phGoneN', { n: expired })}</p>);
  const [urls, setUrls] = useState<(string | null)[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [zoom, setZoom] = useState<number | null>(null);
  const name = (i: number) => (paths.length === 1 ? m('ph') : m('phOf', { i: i + 1, n: paths.length }));
  if (paths.length === 0) return notes.length > 0 ? <div className="space-y-2">{notes}</div> : null;
  async function show() {
    setBusy(true);
    setUrls(await Promise.all(paths.map((p) => api.media.url(p).catch(() => null))));
    setBusy(false);
  }
  if (!urls) return <div className="space-y-2">{notes}<Button size="sm" variant="secondary" loading={busy} icon={<ImageIcon className="h-4 w-4" aria-hidden />} onClick={() => void show()}>{paths.length === 1 ? m('phShow1') : m('phShowN', { n: paths.length })}</Button></div>;
  return (
    <div className="space-y-2">
      {notes}
      {urls.map((u, i) => u
        ? <button key={paths[i]} type="button" aria-label={m('enlarge', { name: name(i) })} onClick={() => setZoom(i)} className="flex min-h-11 min-w-11 cursor-zoom-in items-center justify-center"><img src={u} alt={name(i)} className="max-h-80 rounded-xl" /></button>
        : <p key={paths[i]} role="alert" className="text-sm text-muted">{m('phFail', { name: name(i) })}</p>)}
      {urls.includes(null) && <Button size="sm" variant="secondary" loading={busy} onClick={() => void show()}>{m('retry')}</Button>}
      <Modal open={zoom !== null} onClose={() => setZoom(null)} title={m('phTitle')}>
        {zoom !== null && <img src={urls[zoom] ?? ''} alt={m('phFull', { name: name(zoom) })} className="mx-auto max-h-[70vh] w-auto max-w-full rounded-xl" />}
      </Modal>
    </div>
  );
}
