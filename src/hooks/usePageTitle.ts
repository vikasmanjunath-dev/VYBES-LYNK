import { useEffect } from 'react';
import { setPageTitle } from '../lib/docTitle';

export function usePageTitle(name: string): void {
  useEffect(() => { setPageTitle(name); return () => setPageTitle(''); }, [name]);
}
