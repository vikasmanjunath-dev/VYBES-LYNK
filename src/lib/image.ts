import { getLang, translate, type Key } from './i18n';

/** A photo problem the student can act on, in their language. */
export class PhotoError extends Error {
  constructor(key: Key) { super(translate(getLang(), key)); this.name = 'PhotoError'; }
}

/**
 * Profile photo: same re-encoding as a chat photo, at a smaller size. Never falls back to the original file, which can
 * carry GPS and camera details and would sit at a public address.
 */
export async function resizeImage(file: File, max = 512): Promise<File> {
  return new File([await prepareChatPhoto(file, max)], 'avatar.jpg', { type: 'image/jpeg' });
}

export function fileToDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result));
    fr.onerror = () => reject(fr.error ?? new Error('read failed'));
    fr.readAsDataURL(file);
  });
}

/**
 * Prepares a chat photo: fixes rotation, scales to at most 1280 px, re-encodes as JPEG (this drops EXIF such as GPS and camera
 * details) and tightens quality until it fits in 1.4 MB. Throws a readable message if the file is not a usable image.
 */
export async function prepareChatPhoto(file: Blob, max = 1280, limit = 1_400_000): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new PhotoError('img.choose');
  if (file.size > 25_000_000) throw new PhotoError('img.large');
  if (typeof createImageBitmap !== 'function') throw new PhotoError('img.unsupported');
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => { throw new PhotoError('img.read'); });
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bmp.width * scale));
  canvas.height = Math.max(1, Math.round(bmp.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new PhotoError('img.unsupported');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close?.();
  for (const q of [0.82, 0.7, 0.58, 0.45]) {
    const blob: Blob | null = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', q));
    if (blob && blob.size <= limit) return blob;
  }
  throw new PhotoError('img.detail');
}
