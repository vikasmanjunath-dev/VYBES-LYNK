import { ArrowLeft, Trash2 } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Page } from '../components/layout/Page';
import { Button } from '../components/ui/Button';
import { SelectField, TextAreaField, TextField } from '../components/ui/Field';
import { useToast } from '../context/ToastContext';
import { useToolData } from '../hooks/useToolData';
import { useToolT } from '../hooks/useToolT';
import type { ToolKey } from '../lib/i18nTools';

export const newId = (): string => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export function ToolShell({ title, sub, children }: { title: ToolKey; sub: ToolKey; children: ReactNode }) {
  const tt = useToolT();
  return (
    <Page title={tt(title)} subtitle={tt(sub)} action={<Link to="/tools" aria-label={tt('hub_title')} className="hit44 grid h-11 w-11 place-items-center rounded-full text-accent"><ArrowLeft className="h-5 w-5" aria-hidden /></Link>}>
      <div className="space-y-3">{children}</div>
    </Page>
  );
}

/** `useToolData` that says so when the device will not store it. */
export function useTool<T>(name: string, fallback: T): [T, (next: T | ((p: T) => T)) => boolean] {
  const [v, set] = useToolData(name, fallback);
  const { toast } = useToast();
  const tt = useToolT();
  return [v, (next) => { const ok = set(next); if (!ok) toast({ title: tt('full'), tone: 'error' }); return ok; }];
}

export interface FieldSpec { k: string; label: string; type?: 'text' | 'number' | 'date' | 'time' | 'tel' | 'url' | 'area' | 'select'; options?: [string, string][]; init?: string; max?: number }

/** A small add form. `onAdd` returns false to refuse; the typed values then stay for correcting. */
export function Form({ fields, onAdd, cta }: { fields: FieldSpec[]; onAdd: (v: Record<string, string>) => boolean; cta?: string }) {
  const tt = useToolT();
  const blank = () => Object.fromEntries(fields.map((f) => [f.k, f.init ?? f.options?.[0]?.[0] ?? '']));
  const [v, setV] = useState<Record<string, string>>(blank);
  const [bad, setBad] = useState(false);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const ok = onAdd(Object.fromEntries(fields.map((f) => [f.k, (v[f.k] ?? f.init ?? f.options?.[0]?.[0] ?? '').trim()])));
    setBad(!ok);
    if (ok) setV(blank());
  };
  return (
    <form onSubmit={submit} noValidate className="card grid gap-3 p-4 sm:grid-cols-2">
      {fields.map((f) => {
        const p = { label: f.label, value: v[f.k] ?? f.init ?? '', onChange: (e: { target: { value: string } }) => setV({ ...v, [f.k]: e.target.value }) };
        if (f.type === 'select') return <SelectField key={f.k} {...p}>{f.options?.map(([val, text]) => <option key={val} value={val}>{text}</option>)}</SelectField>;
        if (f.type === 'area') return <TextAreaField key={f.k} {...p} maxLength={f.max ?? 500} rows={4} className="sm:col-span-2" />;
        return <TextField key={f.k} {...p} type={f.type ?? 'text'} maxLength={f.max ?? 500} inputMode={f.type === 'number' ? 'decimal' : undefined} />;
      })}
      {bad && <p role="alert" className="text-footnote font-medium text-danger sm:col-span-2">{tt('check')}</p>}
      <Button type="submit" variant="primary" className="sm:col-span-2">{cta ?? tt('add')}</Button>
    </form>
  );
}

/** One saved item: text on the left, its actions and delete on the right. */
export function Row({ title, note, onDel, children }: { title: ReactNode; note?: ReactNode; onDel?: () => void; children?: ReactNode }) {
  const tt = useToolT();
  return (
    <li className="card flex flex-wrap items-center gap-2 p-4">
      <div className="min-w-[10rem] flex-1 break-words">
        <p className="font-semibold">{title}</p>
        {note && <div className="whitespace-pre-line text-[0.8125rem] text-muted">{note}</div>}
      </div>
      {children}
      {onDel && <button type="button" onClick={onDel} aria-label={`${tt('remove')}: ${typeof title === 'string' ? title : ''}`} className="hit44 grid h-11 w-11 place-items-center rounded-full text-muted"><Trash2 className="h-4 w-4" aria-hidden /></button>}
    </li>
  );
}

export const List = ({ children }: { children: ReactNode }) => <ul className="space-y-2">{children}</ul>;
export function Empty({ when }: { when: boolean }) {
  const tt = useToolT();
  return when ? <p className="px-1 text-subhead text-muted">{tt('empty')}</p> : null;
}
export const Stat = ({ children }: { children: ReactNode }) => <p className="card p-4 text-title3" role="status">{children}</p>;
export function Tick({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return <label className="flex min-h-11 min-w-11 cursor-pointer items-center gap-2" data-testid="tick-hit"><input type="checkbox" className="h-5 w-5" checked={checked} onChange={onChange} />{label}</label>;
}
