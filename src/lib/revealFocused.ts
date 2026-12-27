/** Inside the app the web view shrinks when the keyboard opens and can leave the box being typed in half under it. */
export function revealFocused(view: EventTarget): () => void {
  const onResize = () => {
    const el = document.activeElement;
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) el.scrollIntoView({ block: 'center' });
  };
  view.addEventListener('resize', onResize);
  return () => view.removeEventListener('resize', onResize);
}
