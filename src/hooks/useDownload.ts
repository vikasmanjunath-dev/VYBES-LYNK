import { useCallback } from 'react';
import { useToast } from '../context/ToastContext';
import { appOrigin, isNative } from '../lib/native';
import { useT } from './useT';

/** Saves a file from the browser. The Android app's web view ignores downloads, so there the person is told to use the website. */
export function useDownload(): (name: string, file: Blob) => boolean {
  const { toast } = useToast();
  const { t } = useT();
  return useCallback((name: string, file: Blob) => {
    if (isNative) { toast({ title: t('dl.web').replace('{url}', () => appOrigin()), tone: 'info' }); return false; }
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return true;
  }, [toast, t]);
}
