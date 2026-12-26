import { Plus, X } from 'lucide-react';
import { useId, useState } from 'react';
import { MAX_INTEREST_LEN, SUGGESTED_INTERESTS } from '../config/options';
import { useT } from '../hooks/useT';
import { cleanInterests } from '../lib/validation';
import { Button } from './ui/Button';
import { Chip } from './ui/Chip';

/** Free-text tag input with tappable suggestions. Tags are lower-cased and de-duplicated. */
export function TagInput({ label, value, onChange, max = 10 }: { label: string; value: string[]; onChange: (v: string[]) => void; max?: number }) {
  const id = useId();
  const { t } = useT();
  const [text, setText] = useState('');
  const full = value.length >= max;

  function add(raw: string) {
    const next = cleanInterests([...value, ...raw.split(',')]).slice(0, max);
    onChange(next);
    setText('');
  }
  const suggestions = SUGGESTED_INTERESTS.filter((s) => !value.includes(s)).slice(0, 8);

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-semibold">{label} <span className="font-normal text-muted">({value.length}/{max})</span></label>
      <div className="flex gap-2">
        <input id={id} className="input" value={text} maxLength={MAX_INTEREST_LEN} disabled={full} placeholder={t(full ? 'tg.full' : 'tg.type')}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.nativeEvent.isComposing) return; if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); if (text.trim()) add(text); } }} />
        <Button aria-label={t('tg.addAria').replace('{label}', label)} disabled={full || !text.trim()} onClick={() => add(text)} icon={<Plus className="h-4 w-4" aria-hidden />}>{t('tg.add')}</Button>
      </div>
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label={t('tg.selected')}>
          {value.map((tag) => (
            <li key={tag}>
              <Chip tone="accent" className="gap-1 pr-0.5">
                #{tag}
                <button type="button" aria-label={t('tg.remove').replace('{t}', tag)} onClick={() => onChange(value.filter((x) => x !== tag))} className="hit44 grid h-8 w-8 place-items-center rounded-full hover:ring-1 hover:ring-inset hover:ring-accent">
                  <X className="h-3 w-3" aria-hidden />
                </button>
              </Chip>
            </li>
          ))}
        </ul>
      )}
      {!full && suggestions.length > 0 && (
        <div className="flex flex-wrap gap-1.5" aria-label={t('tg.sugg')}>
          {suggestions.map((s) => (
            <button key={s} type="button" onClick={() => add(s)} className="hit44 rounded-full bg-accent/10 px-3 py-1 text-[0.8125rem] font-semibold text-accent active:scale-95">+ {s}</button>
          ))}
        </div>
      )}
    </div>
  );
}
