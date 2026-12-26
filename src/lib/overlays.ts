/** Closes whatever lies on top (dialog, menu, map card), the way Escape does. False when nothing is open. */
export function closeTopOverlay(): boolean {
  const open = document.querySelectorAll<HTMLElement>('[role="dialog"], [role="menu"], [data-overlay]');
  const top = open[open.length - 1];
  if (!top) return false;
  const from = top.contains(document.activeElement) ? document.activeElement! : top;
  from.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  return true;
}
