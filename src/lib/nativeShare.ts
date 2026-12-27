/** The phone's share sheet inside the Android app, whose web view has neither `navigator.share` nor file downloads. */
import { isNative } from './native';
import { Shell } from './shell';


export type NativeShareResult = 'shared' | 'cancelled' | 'failed';
const DIR = 'shared';

const base64 = (b: Blob) => new Promise<string>((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(String(r.result).replace(/^data:[^,]*,/, ''));
  r.onerror = () => rej(r.error);
  r.readAsDataURL(b);
});

/** Files handed to the share sheet are copies in the app's cache. They can hold personal data, so they are removed
 *  before the next one is written and at log-out (not right away: the receiving app may still be reading). */
export async function clearShared(): Promise<void> {
  if (!isNative) return;
  try {
    const { Filesystem, Directory } = await import('@capacitor/filesystem');
    await Filesystem.rmdir({ path: DIR, directory: Directory.Cache, recursive: true });
  } catch { /* nothing was shared yet */ }
}

export async function nativeShare(data: { title?: string; text?: string; url?: string }, file?: { name: string; blob: Blob }): Promise<NativeShareResult> {
  try {
    const { Share } = await import('@capacitor/share');
    let files: string[] | undefined;
    if (file) {
      const { Filesystem, Directory } = await import('@capacitor/filesystem');
      await clearShared();
      const { uri } = await Filesystem.writeFile({ path: `${DIR}/${file.name}`, data: await base64(file.blob), directory: Directory.Cache, recursive: true });
      files = [uri];
      // a calendar file is opened, so that the calendar app can add it; the share sheet never offers calendars
      if (file.name.endsWith('.ics')) {
        try { await Shell.open({ uri, type: 'text/calendar' }); return 'shared'; } catch { /* no app for it: share instead */ }
      }
    }
    await Share.share({ ...data, ...(files ? { files } : {}) });
    return 'shared';
  } catch (e) {
    return /cancel|in progress/i.test((e as { message?: string }).message ?? '') ? 'cancelled' : 'failed';
  }
}
