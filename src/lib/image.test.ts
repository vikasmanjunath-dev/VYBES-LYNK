// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { prepareChatPhoto, resizeImage } from './image';

const file = () => new File(['exif-gps-bytes'], 'me.heic', { type: 'image/heic' });
const draw = vi.fn();
function canvas(sizes: number[]) {
  let i = 0;
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ fillRect: vi.fn(), drawImage: draw } as never);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (cb) { cb(new Blob([new Uint8Array(sizes[i++] ?? 1)], { type: 'image/jpeg' })); });
}
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); draw.mockClear(); });

describe('photo preparation', () => {
  it('scales to the limit and re-encodes, so the original bytes never leave the phone', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 4000, height: 2000 }));
    canvas([10]);
    const out = await resizeImage(file(), 512);
    expect([out.type, out.size, out.name]).toEqual(['image/jpeg', 10, 'avatar.jpg']);
    expect(draw.mock.calls[0]!.slice(1)).toEqual([0, 0, 512, 256]);
  });

  it('lowers the quality until the photo fits', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 100, height: 100 }));
    canvas([900, 900, 50]);
    expect((await prepareChatPhoto(file(), 1280, 100)).size).toBe(50);
  });

  it('refuses a photo it cannot read instead of uploading the original', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn().mockRejectedValue(new Error('unsupported')));
    await expect(resizeImage(file())).rejects.toThrow('could not be read');
    vi.stubGlobal('createImageBitmap', undefined);
    await expect(resizeImage(file())).rejects.toThrow('not supported');
  });
});
