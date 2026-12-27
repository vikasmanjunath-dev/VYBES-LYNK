import { Button } from '../components/ui/Button';
import { TextAreaField, TextField } from '../components/ui/Field';
import { useAuth } from '../context/AuthContext';
import { useDownload } from '../hooks/useDownload';
import { useToolT } from '../hooks/useToolT';
import { isNative } from '../lib/native';
import { safeUrl } from '../lib/tools/links';
import { EMPTY_RESUME, toText, type Entry, type Resume } from '../lib/tools/resume';
import { Form, List, Row, ToolShell, useTool } from './kit';

export default function ResumeTool() {
  const tt = useToolT();
  const { profile } = useAuth();
  const download = useDownload();
  const [r, set] = useTool<Resume>('resume', EMPTY_RESUME);
  const name = profile?.full_name ?? '';
  const study = profile ? `${profile.branch}, ${tt('rs_year', { n: profile.year })}` : '';
  const skills = r.skills || (profile?.interests ?? []).join(', ');
  const head = { edu: tt('rs_edu'), projects: tt('rs_projects'), skills: tt('rs_skills'), links: tt('rs_link') };
  const full: Resume = { ...r, headline: r.headline || study, skills };
  const list = (k: 'edu' | 'projects') => (
    <>
      <h2 className="text-title3">{head[k]}</h2>
      <List>{r[k].map((e, i) => <Row key={i} title={e.title} note={[e.detail, e.year].filter(Boolean).join(' · ')} onDel={() => set({ ...r, [k]: r[k].filter((_, j) => j !== i) })} />)}</List>
      <Form fields={[{ k: 'title', label: `${head[k]}: ${tt('rs_name')}`, max: 100 }, { k: 'detail', label: `${head[k]}: ${tt('rs_detail')}` }, ...(k === 'edu' ? [{ k: 'year', label: tt('rs_yr'), max: 20 }] : [])]}
        onAdd={(v) => !!v.title && r[k].length < 20 && set({ ...r, [k]: [...r[k], { title: v.title, detail: v.detail ?? '', year: v.year } as Entry] })} />
    </>
  );
  return (
    <ToolShell title="rs_title" sub="rs_sub">
      <p className="px-1 text-footnote text-muted">{tt('rs_private')}</p>
      <div className="card grid gap-3 p-4">
        {(['headline', 'email', 'phone'] as const).map((k) => <TextField key={k} label={tt(`rs_${k}`)} maxLength={120} value={r[k]} onChange={(e) => set({ ...r, [k]: e.target.value })} />)}
        <TextAreaField label={tt('rs_skills')} maxLength={500} value={skills} onChange={(e) => set({ ...r, skills: e.target.value })} />
      </div>
      {list('edu')}
      {list('projects')}
      <List>{r.links.map((l) => <Row key={l} title={l} onDel={() => set({ ...r, links: r.links.filter((x) => x !== l) })} />)}</List>
      <Form fields={[{ k: 'link', label: tt('rs_link'), type: 'url', max: 200 }]} onAdd={(v) => { const u = safeUrl(v.link!); return !!u && r.links.length < 8 && set({ ...r, links: [...new Set([...r.links, u])] }); }} />
      <article id="resume-sheet" className="vl-print card space-y-2 p-5">
        <h2 className="text-title2">{name}</h2>
        <p>{full.headline}</p>
        <p className="text-subhead">{[r.email, r.phone, ...r.links].filter(Boolean).join(' · ')}</p>
        {(['edu', 'projects'] as const).map((k) => r[k].length > 0 && <section key={k}><h3 className="font-bold">{head[k]}</h3><ul>{r[k].map((e, i) => <li key={i}><strong>{e.title}</strong> {[e.detail, e.year].filter(Boolean).join(' · ')}</li>)}</ul></section>)}
        {skills && <section><h3 className="font-bold">{head.skills}</h3><p className="whitespace-pre-line">{skills}</p></section>}
      </article>
      {isNative
        ? <Button variant="primary" onClick={() => void download('resume.txt', new Blob([toText(full, name, head)], { type: 'text/plain;charset=utf-8' }))}>{tt('rs_text')}</Button>
        : <Button variant="primary" onClick={() => window.print()}>{tt('rs_print')}</Button>}
    </ToolShell>
  );
}
