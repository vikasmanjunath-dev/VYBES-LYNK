import { useState } from 'react';
import { Button } from '../components/ui/Button';
import { useToast } from '../context/ToastContext';
import { useToolT } from '../hooks/useToolT';
import { shareOrCopy } from '../lib/share';
import { decodeDeck, encodeDeck, MAX_CARDS, MAX_DECKS, next, type Card, type Deck } from '../lib/tools/cards';
import { Empty, Form, List, newId, Row, ToolShell, useTool } from './kit';

type Stored = Deck & { id: string };

export default function CardsTool() {
  const tt = useToolT();
  const { toast } = useToast();
  const [decks, set] = useTool<Stored[]>('cards', []);
  const [open, setOpen] = useState('');
  const [run, setRun] = useState<{ queue: Card[]; shown: boolean; n: number; m: number } | null>(null);
  const deck = decks.find((d) => d.id === open);
  const share = async (d: Deck) => { const text = encodeDeck(d); if ((await shareOrCopy({ title: d.name, text }, text)) === 'copied') toast({ title: tt('copied'), tone: 'success' }); };
  const answer = (knew: boolean) => setRun((r) => r && { queue: next(r.queue, knew), shown: false, n: r.n + (knew ? 1 : 0), m: r.m + (knew ? 0 : 1) });
  if (run) {
    const card = run.queue[0];
    return (
      <ToolShell title="fc_title" sub="fc_sub">
        {card ? (
          <div className="card space-y-3 p-6 text-center" role="status">
            <p className="whitespace-pre-line text-title3">{card.front}</p>
            {run.shown ? <><p className="whitespace-pre-line">{card.back}</p><div className="flex justify-center gap-2"><Button variant="success" onClick={() => answer(true)}>{tt('fc_knew')}</Button><Button onClick={() => answer(false)}>{tt('fc_again')}</Button></div></> : <Button variant="primary" onClick={() => setRun({ ...run, shown: true })}>{tt('fc_show')}</Button>}
          </div>
        ) : <p className="card p-4" role="status">{tt('fc_done', { n: run.n, m: run.m })}</p>}
        <Button variant="ghost" onClick={() => setRun(null)}>{tt('done')}</Button>
      </ToolShell>
    );
  }
  return (
    <ToolShell title="fc_title" sub="fc_sub">
      <Empty when={!decks.length} />
      <List>
        {decks.map((d) => (
          <Row key={d.id} title={d.name} note={`${d.cards.length}`} onDel={() => set((x) => x.filter((y) => y.id !== d.id))}>
            <Button size="sm" onClick={() => setOpen(open === d.id ? '' : d.id)} aria-expanded={open === d.id}>{tt('fc_edit')}</Button>
            <Button size="sm" disabled={!d.cards.length} onClick={() => setRun({ queue: d.cards, shown: false, n: 0, m: 0 })}>{tt('fc_review')}</Button>
            <Button size="sm" variant="ghost" onClick={() => void share(d)}>{tt('fc_share')}</Button>
          </Row>
        ))}
      </List>
      {deck && <>
        <h2 className="text-title3">{deck.name}</h2>
        <List>{deck.cards.map((c, i) => <Row key={i} title={c.front} note={c.back} onDel={() => set((x) => x.map((d) => (d.id === deck.id ? { ...d, cards: d.cards.filter((_, j) => j !== i) } : d)))} />)}</List>
        <Form fields={[{ k: 'front', label: tt('fc_front') }, { k: 'back', label: tt('fc_back') }]} onAdd={(v) => {
          if (!v.front || !v.back || deck.cards.length >= MAX_CARDS) return false;
          const ok = set((x) => x.map((d) => (d.id === deck.id ? { ...d, cards: [...d.cards, { front: v.front!, back: v.back! }] } : d)));
          return ok;
        }} />
      </>}
      {!deck && <Form fields={[{ k: 'name', label: tt('fc_deck'), max: 60 }]} onAdd={(v) => {
        if (!v.name || decks.length >= MAX_DECKS) return false;
        const id = newId();
        setOpen(id);
        return set((x) => [...x, { id, name: v.name!, cards: [] }]);
      }} />}
      <Form cta={tt('fc_import')} fields={[{ k: 'text', label: tt('fc_paste'), type: 'area', max: 250_000 }]} onAdd={(v) => {
        try { const d = decodeDeck(v.text!); return decks.length < MAX_DECKS && set((x) => [...x, { ...d, id: newId() }]); }
        catch { toast({ title: tt('fc_bad'), tone: 'error' }); return false; }
      }} />
    </ToolShell>
  );
}
