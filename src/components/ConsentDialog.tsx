import { Eye, EyeOff, MapPin, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { CAMPUS } from '../config/campus';
import { Button } from './ui/Button';
import { Modal } from './ui/Modal';

/** Shown before the first-ever location share. Nothing is read until the person agrees. */
export function ConsentDialog({ open, onClose, onAgree }: { open: boolean; onClose: () => void; onAgree: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  return (
    <Modal open={open} onClose={onClose} title="Share your location on campus?" variant="sheet" noBackdropClose>
      <div className="space-y-3 text-sm">
        <p className="text-muted">
          "Go live" lets other verified students at {CAMPUS.name} see you on the campus map so you can meet up. It is <strong className="text-ink">off by default</strong> and you are in control.
        </p>
        <Row icon={<MapPin className="h-4 w-4" />} title="What others can see">
          Your connections see your position rounded to about 10 m. If you choose "Everyone on campus" in Profile, other students see only the roughly 100 m area you are in (the default is connections only). They also see your name, photo, branch, year and vibes, only while Go live is on and only when you are inside the campus boundary.
        </Row>
        <Row icon={<ShieldCheck className="h-4 w-4" />} title="What stays private">
          Your USN, email and phone are never on the map. We keep only your latest position, never a history.
        </Row>
        <Row icon={<EyeOff className="h-4 w-4" />} title="How to stop">
          Switch Go live off, or turn on Ghost mode to hide from the map while you browse. You also disappear automatically about 3 minutes after your last update.
        </Row>
        <Row icon={<Eye className="h-4 w-4" />} title="Your browser will ask too">
          After you agree, your browser asks for location permission. Nothing is read before that.
        </Row>
      </div>
      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button onClick={onClose}>Not now</Button>
        <Button variant="primary" loading={busy} data-autofocus onClick={async () => { setBusy(true); try { await onAgree(); } finally { setBusy(false); } }}>
          I agree - go live
        </Button>
      </div>
    </Modal>
  );
}

function Row({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3 rounded-[14px] bg-[rgb(var(--fill)/.14)] p-3">
      <span className="mt-0.5 text-accent" aria-hidden>{icon}</span>
      <div><p className="font-bold">{title}</p><p className="text-muted">{children}</p></div>
    </div>
  );
}
