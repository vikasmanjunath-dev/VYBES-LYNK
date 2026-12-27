import { useCallback } from 'react';
import { useToast } from '../context/ToastContext';
import { isNative } from '../lib/native';
import { nativeShare, type NativeShareResult } from '../lib/nativeShare';
import { useT } from './useT';

/** Saves a file. The Android app's web view ignores downloads, so there the file goes to the share sheet (save, send, open in calendar). */
export function useDownload(): (name: string, file: Blob) => Promise<'saved' | NativeShareResult> {
  const { toast } = useToast();
  const { t } = useT();
  return useCallback(async (name: string, file: Blob) => {
    if (isNative) {
      const r = await nativeShare({}, { name, blob: file });
      if (r === 'failed') toast({ title: t('dl.fail'), tone: 'error' });
      return r;
    }
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return 'saved';
  }, [toast, t]);
}
