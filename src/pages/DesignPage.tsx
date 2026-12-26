import clsx from 'clsx';
import { Bell, Inbox, Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { buildPin } from '../components/map/CampusMap';
import { Avatar } from '../components/ui/Avatar';
import { Button } from '../components/ui/Button';
import { Chip, Segmented, ToggleChip } from '../components/ui/Chip';
import { TextAreaField, SelectField, TextField } from '../components/ui/Field';
import { CardSkeletons, EmptyState, ErrorState } from '../components/ui/Feedback';
import { Modal } from '../components/ui/Modal';
import { Toggle } from '../components/ui/Toggle';
import { useToast } from '../context/ToastContext';
import { DETENTS } from '../components/map/sheet';

const TYPE = [
  ['Large Title', 'text-largetitle', '34 / 41 · 700'], ['Title 1', 'text-title1', '28 / 34 · 700'], ['Title 2', 'text-title2', '22 / 28 · 600'],
  ['Title 3', 'text-title3', '20 / 25 · 600'], ['Headline', 'text-headline', '17 / 22 · 600'], ['Body', 'text-body', '17 / 22 · 400'],
  ['Callout', 'text-callout', '16 / 21'], ['Subhead', 'text-subhead', '15 / 20'], ['Footnote', 'text-footnote', '13 / 18'], ['Caption', 'text-caption', '12 / 16'],
] as const;
const SWATCHES = [['bg', 'bg-bg'], ['surface', 'bg-surface'], ['surface-2', 'bg-surface-2'], ['blue', 'bg-sysblue'], ['green', 'bg-sysgreen'], ['red', 'bg-sysred'], ['orange', 'bg-sysorange'], ['purple', 'bg-syspurple'], ['pink', 'bg-syspink']] as const;

function Pin({ kind, name }: { kind: 'me' | 'friend' | 'requested' | 'other'; name: string }) {
  const host = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    el.replaceChildren(buildPin({ id: name, full_name: name, avatar_url: null }, kind));
  }, [kind, name]);
  return <span ref={host} className="inline-block h-10 w-10" aria-label={`${kind} pin`} role="img" />;
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="space-y-3"><h3 className="px-1 text-footnote font-semibold uppercase tracking-wide text-muted">{title}</h3>{children}</section>;
}

function Showcase({ scheme }: { scheme: 'light' | 'dark' }) {
  const { toast } = useToast();
  const [on, setOn] = useState(true);
  const [seg, setSeg] = useState<'a' | 'b' | 'c'>('a');
  const [chip, setChip] = useState(true);
  const [modal, setModal] = useState(false);
  return (
    <div className={clsx(scheme, 'min-w-0 space-y-8 rounded-sheet bg-bg p-4 text-ink')} data-testid={`design-${scheme}`}>
      <h2 className="text-title1">{scheme === 'dark' ? 'Dark' : 'Light'}</h2>

      <Group title="Typography">
        <div className="card divide-y-[0.5px] divide-line">
          {TYPE.map(([n, c, spec]) => <div key={n} className="flex items-baseline justify-between gap-3 px-4 py-2"><span className={c}>{n}</span><span className="text-caption text-muted">{spec}</span></div>)}
        </div>
      </Group>

      <Group title="Colour">
        <div className="grid grid-cols-3 gap-2">
          {SWATCHES.map(([n, c]) => <div key={n} className="space-y-1"><div className={clsx('h-12 rounded-control border-[0.5px] border-line', c)} /><p className="text-caption text-muted">{n}</p></div>)}
        </div>
      </Group>

      <Group title="Buttons">
        <div className="flex flex-wrap gap-2">
          <Button variant="primary">Primary</Button><Button>Secondary</Button><Button variant="danger">Destructive</Button><Button variant="ghost">Plain</Button>
          <Button variant="primary" size="sm">Small pill</Button><Button variant="primary" disabled>Disabled</Button><Button variant="primary" loading>Loading</Button>
        </div>
      </Group>

      <Group title="Text fields">
        <TextField label="Full name" placeholder="Aarav Joshi" />
        <TextField label="Email" defaultValue="not-an-email" error="Enter a valid college email." />
        <SelectField label="Branch"><option>CSE</option><option>ECE</option></SelectField>
        <TextAreaField label="Short bio" hint="Up to 280 characters." />
      </Group>

      <Group title="Switch, segmented control, chips">
        <div className="card flex items-center justify-between p-4"><span className="text-headline">Go live</span><Toggle label="Go live" checked={on} onChange={setOn} /></div>
        <Segmented label="Segments" value={seg} onChange={setSeg} options={[{ value: 'a', label: 'System' }, { value: 'b', label: 'Light' }, { value: 'c', label: 'Dark' }]} />
        <div className="flex flex-wrap gap-2"><ToggleChip selected={chip} onClick={() => setChip(!chip)}>Selected</ToggleChip><ToggleChip selected={false} onClick={() => undefined}>Chip</ToggleChip><Chip>Default</Chip><Chip tone="accent">#coding</Chip><Chip tone="vibe">Chill</Chip></div>
      </Group>

      <Group title="Grouped list">
        <ul className="card rows overflow-hidden">
          {['Aarav Joshi', 'Aisha Sharma', 'Ananya Kulkarni'].map((n, i) => (
            <li key={n} className="flex min-h-14 items-center gap-3 px-4"><Avatar name={n} id={n} size="sm" /><div className="min-w-0 flex-1"><p className="truncate text-headline">{n}</p><p className="text-footnote text-muted">CSE · Year {i + 2}</p></div><span aria-hidden className="text-[rgb(var(--fill)/0.6)]">›</span></li>
          ))}
        </ul>
      </Group>

      <Group title="Avatars and map pins">
        <div className="flex flex-wrap items-center gap-3">
          {(['xs', 'sm', 'md', 'lg'] as const).map((s) => <Avatar key={s} name="Tara Testwell" id="tara" size={s} />)}
          <Pin kind="me" name="Me Me" /><Pin kind="friend" name="Friend F" /><Pin kind="requested" name="Req R" /><Pin kind="other" name="Other O" />
          <span className="vl-cluster glass" aria-label="cluster of 12">12</span>
        </div>
      </Group>

      <Group title="Bottom sheet (detents)">
        <div className="glass relative rounded-sheet p-4 shadow-sheet">
          <div aria-hidden className="mx-auto mb-3 h-[5px] w-9 rounded-[3px] bg-[rgb(var(--fill)/0.45)]" />
          <div className="flex items-center gap-4"><Avatar name="Aarav Joshi" id="aarav" size="lg" /><div><h4 className="text-title2">Aarav Joshi</h4><p className="text-subhead text-muted">B.E. · Year 3 · CSE</p></div></div>
          <div className="mt-3 flex flex-wrap gap-1.5"><Chip tone="vibe">Coder</Chip><Chip tone="accent">#music</Chip></div>
          <Button variant="primary" full className="mt-4">Send Request</Button>
          <p className="mt-3 text-caption text-muted">Detents: {DETENTS.map((d) => `${d * 100}%`).join(' / ')} of the map height.</p>
        </div>
      </Group>

      <Group title="Toast, modal, states">
        <div className="flex flex-wrap gap-2">
          <Button icon={<Bell className="h-4 w-4" aria-hidden />} onClick={() => toast({ title: 'Request sent', body: 'Aarav will be notified.', tone: 'success' })}>Show toast</Button>
          <Button onClick={() => setModal(true)}>Open modal</Button>
        </div>
        <EmptyState icon={<Inbox />} title="No pending requests" action={<Button size="sm" icon={<Search className="h-4 w-4" aria-hidden />}>Find people</Button>}>When someone wants to connect, you will see it here.</EmptyState>
        <ErrorState message="Could not load people." onRetry={() => undefined} />
        <CardSkeletons count={1} />
      </Group>
      <Modal open={modal} onClose={() => setModal(false)} title="Share your location?">
        <p className="text-subhead text-muted">Only people on campus see your pin. USN, email and phone are never on the map.</p>
        <div className="mt-4 flex flex-wrap justify-end gap-2"><Button onClick={() => setModal(false)}>Not now</Button><Button variant="primary" onClick={() => setModal(false)}>I agree</Button></div>
      </Modal>
    </div>
  );
}

/** Every component in light and dark, side by side. Public so it can be reviewed without signing in. */
export default function DesignPage() {
  return (
    <main className="mx-auto min-h-dvh max-w-6xl bg-bg px-4 py-6 text-ink">
      <h1 className="mb-1 text-largetitle">VYBES LYNK design system</h1>
      <p className="mb-6 text-body text-muted">Apple-style tokens and components, shown in light and dark.</p>
      <div className="grid gap-6 md:grid-cols-2"><Showcase scheme="light" /><Showcase scheme="dark" /></div>
    </main>
  );
}
