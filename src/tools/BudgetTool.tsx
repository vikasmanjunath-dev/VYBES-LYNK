import { TextField } from '../components/ui/Field';
import { useToolT } from '../hooks/useToolT';
import { addSpend, CATS, monthStats, type Budget, type Cat } from '../lib/tools/budget';
import { isoDay } from '../lib/tools/dates';
import { inr, toPaise } from '../lib/tools/money';
import { Empty, Form, List, newId, Row, Stat, ToolShell, useTool } from './kit';

export default function BudgetTool() {
  const tt = useToolT();
  const [b, set] = useTool<Budget>('budget', { limit: 0, spends: [] });
  const m = monthStats(b);
  return (
    <ToolShell title="bg_title" sub="bg_sub">
      <p className="px-1 text-footnote text-muted">{tt('bg_no')}</p>
      <TextField label={tt('bg_limit')} type="number" min={0} value={b.limit ? b.limit / 100 : ''} onChange={(e) => set({ ...b, limit: toPaise(e.target.value) ?? 0 })} />
      <Stat>{tt('bg_spent')}: {inr(m.spent)}{b.limit > 0 && <> · {m.left < 0 ? `${tt('bg_over')} ${inr(-m.left)}` : `${tt('bg_left')} ${inr(m.left)} · ${tt('bg_perday')} ${inr(m.perDay)}`}</>}</Stat>
      {m.byCat.length > 0 && <p className="px-1 text-subhead">{m.byCat.map(([c, n]) => `${tt(`bg_cat_${c}`)} ${inr(n)}`).join(' · ')}</p>}
      <Empty when={!m.spends.length} />
      <List>{m.spends.map((s) => <Row key={s.id} title={inr(s.amount)} note={`${tt(`bg_cat_${s.cat}`)} · ${s.date}${s.note ? ` · ${s.note}` : ''}`} onDel={() => set({ ...b, spends: b.spends.filter((x) => x.id !== s.id) })} />)}</List>
      <Form fields={[{ k: 'amount', label: tt('bg_amount'), type: 'number' }, { k: 'cat', label: tt('bg_cat'), type: 'select', options: CATS.map((c) => [c, tt(`bg_cat_${c}`)]) }, { k: 'note', label: tt('bg_note'), max: 80 }]} onAdd={(v) => {
        const amount = toPaise(v.amount!);
        const next = amount === null ? null : addSpend(b, { id: newId(), amount, cat: v.cat as Cat, note: v.note!, date: isoDay() });
        return !!next && set(next);
      }} />
    </ToolShell>
  );
}
