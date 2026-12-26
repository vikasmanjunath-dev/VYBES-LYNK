import { useEffect } from 'react';
/** The browser tab title: "(3) Events · VYBES LYNK". The page sets its name, the shell sets how much is waiting. */
const APP = 'VYBES LYNK';
let page = '';
let route = '';
let waiting = 0;
const apply = () => { document.title = `${waiting > 0 ? `(${waiting > 99 ? '99+' : waiting}) ` : ''}${page || route ? `${page || route} · ` : ''}${APP}`; };

export function setPageTitle(name: string): void { page = name; apply(); }
/** The number on the installed app's icon, where the system has one. */
function badge(n: number): void {
  const nav = navigator as Navigator & { setAppBadge?: (n: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
  void (n > 0 ? nav.setAppBadge?.(n) : nav.clearAppBadge?.())?.catch(() => undefined);
}
export function setWaiting(n: number): void { waiting = n; apply(); badge(n); }

/** Name taken from the address, used while no page has given its own. */
export function setRouteTitle(name: string): void { route = name; apply(); }

/** The page's own heading wins while the page is mounted. */
export function usePageTitle(name: string): void {
  useEffect(() => { setPageTitle(name); return () => setPageTitle(''); }, [name]);
}
