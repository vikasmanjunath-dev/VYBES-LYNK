import { useState } from 'react';
import { Button } from '../components/ui/Button';
import { TextField } from '../components/ui/Field';
import { useDownload } from '../hooks/useDownload';
import { useToolT } from '../hooks/useToolT';
import { notesText, searchNotes, type Note } from '../lib/tools/notes';
import { Empty, Form, List, newId, Row, ToolShell, useTool } from './kit';

export default function NotesTool() {
  const tt = useToolT();
  const download = useDownload();
  const [items, set] = useTool<Note[]>('notes', []);
  const [q, setQ] = useState('');
  return (
    <ToolShell title="nt_title" sub="nt_sub">
      {items.length > 0 && <TextField label={tt('nt_search')} type="search" value={q} onChange={(e) => setQ(e.target.value)} />}
      <Empty when={!items.length} />
      <List>{searchNotes(items, q).map((n) => (
        <Row key={n.id} title={n.title} note={n.subject} onDel={() => set(items.filter((x) => x.id !== n.id))}>
          <textarea className="min-h-24 w-full rounded-lg bg-transparent p-2" aria-label={`${tt('nt_body')}: ${n.title}`} maxLength={5000} value={n.body} onChange={(e) => set(items.map((x) => (x.id === n.id ? { ...x, body: e.target.value, updated: Date.now() } : x)))} />
        </Row>
      ))}</List>
      {items.length > 0 && <Button onClick={() => void download('notes.txt', new Blob([notesText(items)], { type: 'text/plain;charset=utf-8' }))}>{tt('nt_export')}</Button>}
      <Form fields={[{ k: 'subject', label: tt('nt_subject'), max: 60 }, { k: 'title', label: tt('nt_head'), max: 100 }, { k: 'body', label: tt('nt_body'), type: 'area', max: 5000 }]}
        onAdd={(v) => !!v.title && items.length < 200 && set([{ id: newId(), subject: v.subject!, title: v.title, body: v.body!, updated: Date.now() }, ...items])} />
    </ToolShell>
  );
}
