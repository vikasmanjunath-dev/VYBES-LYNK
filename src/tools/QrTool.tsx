import { lazy, Suspense, useState } from 'react';
import { TextAreaField } from '../components/ui/Field';
import { Spinner } from '../components/ui/Feedback';
import { useToolT } from '../hooks/useToolT';
import { qrMatrix } from '../lib/qr';
import { ToolShell } from './kit';

const QrCode = lazy(() => import('../components/QrCode'));
const fits = (v: string) => { try { qrMatrix(v); return true; } catch { return false; } };

export default function QrTool() {
  const tt = useToolT();
  const [text, setText] = useState('');
  return (
    <ToolShell title="qr_title" sub="qr_sub">
      <TextAreaField label={tt('qr_text')} rows={3} value={text} onChange={(e) => setText(e.target.value)} />
      {text && (fits(text)
        ? <div className="flex justify-center"><Suspense fallback={<Spinner />}><QrCode value={text} label={tt('qr_label')} /></Suspense></div>
        : <p role="alert">{tt('qr_long')}</p>)}
    </ToolShell>
  );
}
