import { useState } from 'react';
import { TextAreaField } from '../components/ui/Field';
import { useToolT } from '../hooks/useToolT';
import { count } from '../lib/tools/words';
import { Stat, ToolShell } from './kit';

export default function WordsTool() {
  const tt = useToolT();
  const [text, setText] = useState('');
  const c = count(text);
  return (
    <ToolShell title="wc_title" sub="wc_sub">
      <TextAreaField label={tt('wc_text')} rows={10} maxLength={100_000} value={text} onChange={(e) => setText(e.target.value)} />
      <Stat>{tt('wc_words')}: {c.words} · {tt('wc_chars')}: {c.chars} · {tt('wc_sent')}: {c.sentences}</Stat>
    </ToolShell>
  );
}
