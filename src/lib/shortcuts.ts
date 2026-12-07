/** "/" opens search, unless the person is typing, holding a modifier, or a dialog is open. */
export function isSearchShortcut(e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'target' | 'defaultPrevented'>, dialogOpen: boolean): boolean {
  if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || dialogOpen) return false;
  const el = e.target as HTMLElement | null;
  return !el?.closest?.('input, textarea, select, [contenteditable="true"]');
}
