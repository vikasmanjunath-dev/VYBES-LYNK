/** Downscales an image file to at most `max` px (keeps aspect ratio) and returns a JPEG/PNG/WebP blob. */
export async function resizeImage(file: File, max = 512): Promise<File> {
  if (!file.type.startsWith('image/')) throw new Error('Please choose an image file.');
  if (typeof createImageBitmap !== 'function') return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * scale));
    const h = Math.max(1, Math.round(bmp.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(bmp, 0, 0, w, h);
    const blob: Blob | null = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', 0.85));
    if (!blob) return file;
    return new File([blob], 'avatar.jpg', { type: 'image/jpeg' });
  } catch {
    return file;
  }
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
  if (!file.type.startsWith('image/')) throw new Error('Please choose an image.');
  if (file.size > 25_000_000) throw new Error('That photo is too large.');
  if (typeof createImageBitmap !== 'function') throw new Error('Photos are not supported on this device.');
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => { throw new Error('That image could not be read.'); });
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bmp.width * scale));
  canvas.height = Math.max(1, Math.round(bmp.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Photos are not supported on this device.');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close?.();
  for (const q of [0.82, 0.7, 0.58, 0.45]) {
    const blob: Blob | null = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', q));
    if (blob && blob.size <= limit) return blob;
  }
  throw new Error('That photo is too detailed to send. Try a smaller one.');
}
