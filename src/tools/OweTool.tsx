import { useToolT } from '../hooks/useToolT';
import { inr, toPaise } from '../lib/tools/money';
import { net, type Debt } from '../lib/tools/owe';
import { Empty, Form, List, newId, Row, Tick, ToolShell, useTool } from './kit';

export default function OweTool() {
  const tt = useToolT();
  const [items, set] = useTool<Debt[]>('owe', []);
  return (
    <ToolShell title="ow_title" sub="ow_sub">
      <Empty when={!items.length} />
      {net(items).map(([who, n]) => <p key={who} className="card p-4 font-semibold">{who}: {tt(n > 0 ? 'ow_net_in' : 'ow_net_out', { n: inr(Math.abs(n)) })}</p>)}
      <List>{items.map((x) => (
        <Row key={x.id} title={`${x.who} · ${inr(x.amount)}`} note={`${tt(`ow_${x.dir}`)}${x.note ? ` · ${x.note}` : ''}`} onDel={() => set(items.filter((y) => y.id !== x.id))}>
          <Tick label={tt('ow_settle')} checked={x.settled} onChange={() => set(items.map((y) => (y.id === x.id ? { ...y, settled: !y.settled } : y)))} />
        </Row>
      ))}</List>
      <Form fields={[{ k: 'who', label: tt('ow_who'), max: 60 }, { k: 'amount', label: tt('bg_amount'), type: 'number' }, { k: 'dir', label: tt('du_kind'), type: 'select', options: [['lent', tt('ow_lent')], ['borrowed', tt('ow_borrowed')]] }, { k: 'note', label: tt('bg_note'), max: 80 }]} onAdd={(v) => {
        const amount = toPaise(v.amount!);
        return !!v.who && !!amount && items.length < 200 && set([{ id: newId(), who: v.who, amount, dir: v.dir as Debt['dir'], note: v.note!, settled: false }, ...items]);
      }} />
    </ToolShell>
  );
}
