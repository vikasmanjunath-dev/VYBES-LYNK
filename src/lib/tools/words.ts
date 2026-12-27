export function count(text: string): { words: number; chars: number; sentences: number } {
  return {
    words: text.match(/[\p{L}\p{M}\p{N}]+(?:['’-][\p{L}\p{M}\p{N}]+)*/gu)?.length ?? 0,
    chars: [...text].length,
    sentences: text.split(/[.!?।]+/).filter((s) => /[\p{L}\p{N}]/u.test(s)).length,
  };
}
