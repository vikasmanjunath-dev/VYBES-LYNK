import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Highlight } from './Highlight';

const marked = (text: string, q: string | null) => [...render(<p><Highlight text={text} query={q} /></p>).container.querySelectorAll('mark')].map((m) => m.textContent);

describe('Highlight', () => {
  it('marks every searched word, whatever the case', () => expect(marked('Notes and more notes', 'NOTES and')).toEqual(['Notes', 'and', 'notes']));
  it('treats symbols as text, not as a pattern', () => expect(marked('cost (aprox) .*', '(aprox) .*')).toEqual(['(aprox)', '.*']));
  it('marks nothing without a search', () => expect(marked('hello', null)).toEqual([]));
});

describe('Highlight precision', () => {
  const marks = (text: string, query: string) => Array.from(render(<Highlight text={text} query={query} />).container.querySelectorAll('mark'), (m) => m.textContent);
  it('marks accented text found without accents, composed or decomposed', () => {
    expect(marks('Café at one', 'cafe')).toEqual(['Café']);
    expect(marks('Café at one', 'cafe')).toEqual(['Café']);
  });
  it('keeps an Indian-script vowel sign with its letter', () => expect(marks('काम कल', 'क')).toEqual(['का', 'क']));
  it('takes the letter along when only its vowel sign is typed', () => expect(marks('काम', '\u093e')).toEqual(['का']));
  it('merges overlapping words', () => expect(marks('notebook', 'note tebo')).toEqual(['notebo']));
  it('treats punctuation as plain text', () => expect(marks('a+b (c)', '+b (c')).toEqual(['+b', '(c']));
});
