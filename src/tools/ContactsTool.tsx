import { TextField } from '../components/ui/Field';
import { useToolT } from '../hooks/useToolT';
import { Empty, Form, List, newId, Row, ToolShell, useTool } from './kit';

const PHONE = /^\+?[0-9 ]{3,15}$/;

export default function ContactsTool() {
  const tt = useToolT();
  const [d, set] = useTool<{ blood: string; allergies: string; items: { id: string; label: string; phone: string }[] }>('contacts', { blood: '', allergies: '', items: [] });
  return (
    <ToolShell title="ct_title" sub="ct_sub">
      <p className="px-1 text-footnote text-muted">{tt('ct_local')}</p>
      <div className="card grid gap-3 p-4 sm:grid-cols-2">
        <TextField label={tt('ct_blood')} maxLength={10} value={d.blood} onChange={(e) => set({ ...d, blood: e.target.value })} />
        <TextField label={tt('ct_allergy')} maxLength={200} value={d.allergies} onChange={(e) => set({ ...d, allergies: e.target.value })} />
      </div>
      <Empty when={!d.items.length} />
      <List>{d.items.map((c) => (
        <Row key={c.id} title={c.label} onDel={() => set({ ...d, items: d.items.filter((x) => x.id !== c.id) })}>
          {PHONE.test(c.phone) ? <a className="inline-flex min-h-11 items-center font-semibold text-accent" href={`tel:${c.phone.replace(/ /g, '')}`}>{c.phone}</a> : <span>{c.phone}</span>}
        </Row>
      ))}</List>
      <Form fields={[{ k: 'label', label: tt('ct_label'), max: 60 }, { k: 'phone', label: tt('ct_phone'), type: 'tel', max: 16 }]}
        onAdd={(v) => !!v.label && PHONE.test(v.phone!) && d.items.length < 30 && set({ ...d, items: [...d.items, { id: newId(), label: v.label, phone: v.phone! }] })} />
    </ToolShell>
  );
}
