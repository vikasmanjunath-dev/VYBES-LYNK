import { Button } from '../components/ui/Button';
import { useToast } from '../context/ToastContext';
import { useToolT } from '../hooks/useToolT';
import { shareOrCopy } from '../lib/share';
import { safeUrl } from '../lib/tools/links';
import { summary, type Piece } from '../lib/tools/portfolio';
import { Empty, Form, List, newId, Row, Tick, ToolShell, useTool } from './kit';

export default function PortfolioTool() {
  const tt = useToolT();
  const { toast } = useToast();
  const [items, set] = useTool<Piece[]>('portfolio', []);
  const share = async () => { const text = summary(items); if ((await shareOrCopy({ text }, text)) === 'copied') toast({ title: tt('copied'), tone: 'success' }); };
  return (
    <ToolShell title="pf_title" sub="pf_sub">
      <Empty when={!items.length} />
      <List>{items.map((x) => (
        <Row key={x.id} title={x.title} note={`${tt(`pf_kind_${x.kind}`)}${x.detail ? ` · ${x.detail}` : ''}`} onDel={() => set(items.filter((y) => y.id !== x.id))}>
          {x.url && safeUrl(x.url) && <a href={x.url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center text-accent">{tt('nc_open')}</a>}
          <Tick label={tt('pf_include')} checked={x.show} onChange={() => set(items.map((y) => (y.id === x.id ? { ...y, show: !y.show } : y)))} />
        </Row>
      ))}</List>
      {items.some((x) => x.show) && <Button onClick={() => void share()}>{tt('pf_share')}</Button>}
      <Form fields={[{ k: 'kind', label: tt('du_kind'), type: 'select', options: (['cert', 'project', 'skill'] as const).map((k) => [k, tt(`pf_kind_${k}`)]) }, { k: 'title', label: tt('pf_name'), max: 100 }, { k: 'detail', label: tt('pf_detail') }, { k: 'url', label: tt('pf_link'), type: 'url', max: 200 }]} onAdd={(v) => {
        const url = v.url ? safeUrl(v.url) : null;
        return !!v.title && (!v.url || !!url) && items.length < 100 && set([...items, { id: newId(), kind: v.kind as Piece['kind'], title: v.title, detail: v.detail!, url: url ?? undefined, show: true }]);
      }} />
    </ToolShell>
  );
}
