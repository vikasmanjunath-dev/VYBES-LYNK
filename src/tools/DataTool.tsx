import { useState } from 'react';
import { Button } from '../components/ui/Button';
import { SelectField } from '../components/ui/Field';
import { Modal } from '../components/ui/Modal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useDownload } from '../hooks/useDownload';
import { useToolT } from '../hooks/useToolT';
import { eraseTools, exportTools, importTools } from '../lib/tools/store';
import { ToolShell } from './kit';

export default function DataTool() {
  const tt = useToolT();
  const uid = useAuth().userId ?? 'anon';
  const { toast } = useToast();
  const download = useDownload();
  const [ask, setAsk] = useState<{ json: string } | { erase: string } | null>(null);
  const [one, setOne] = useState('');
  const names = Object.keys((JSON.parse(exportTools(uid)) as { data: Record<string, unknown> }).data);
  const confirm = () => {
    if (!ask) return;
    if ('erase' in ask) { eraseTools(uid, ask.erase || undefined); setOne(''); toast({ title: tt('done'), tone: 'success' }); }
    else try { toast({ title: tt('dt_done', { n: importTools(uid, ask.json) }), tone: 'success' }); } catch { toast({ title: tt('dt_bad'), tone: 'error' }); }
    setAsk(null);
  };
  return (
    <ToolShell title="dt_title" sub="dt_sub">
      <Button full variant="primary" onClick={() => void download('vybes-lynk-tools.json', new Blob([exportTools(uid)], { type: 'application/json' }))}>{tt('dt_export')}</Button>
      <label className="card block p-4 font-semibold">{tt('dt_import')}
        <input type="file" accept=".json,application/json" className="mt-2 block min-h-11 w-full" onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void (f.size > 1_000_000 ? Promise.resolve('') : f.text()).then((json) => setAsk({ json }));
        }} />
      </label>
      <SelectField label={tt('dt_erase_one')} value={one} onChange={(e) => setOne(e.target.value)}>
        <option value="">{tt('dt_all')}</option>
        {names.map((n) => <option key={n} value={n}>{n}</option>)}
      </SelectField>
      <Button full variant="danger" disabled={!names.length} onClick={() => setAsk({ erase: one })}>{tt('dt_erase')}</Button>
      <Modal open={!!ask} onClose={() => setAsk(null)} title={tt('dt_confirm')}>
        <Button full variant="danger" onClick={confirm}>{ask && 'erase' in ask ? tt('dt_erase') : tt('dt_replace')}</Button>
      </Modal>
    </ToolShell>
  );
}
