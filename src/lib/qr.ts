import qrcode from 'qrcode-generator';

/** QR modules (true = dark) for a text, medium error correction. Built on the device. */
export function qrMatrix(value: string): boolean[][] {
  const q = qrcode(0, 'M');
  q.addData(value);
  q.make();
  const n = q.getModuleCount();
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => q.isDark(r, c)));
}
