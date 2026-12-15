import { isolateCoin } from '@/lib/localCoinMask.mjs';
import type { CoinMaskResult, LocalCoinRequest } from '@/types/localCoinPhoto';
interface LocalWorkerScope {
  onmessage: ((event: MessageEvent<LocalCoinRequest>) => void) | null;
  postMessage: (result: CoinMaskResult, transfer: Transferable[]) => void;
}
const scope = globalThis as unknown as LocalWorkerScope;
async function processPhoto(file: Blob): Promise<CoinMaskResult> {
  let bitmap: ImageBitmap | undefined;
  try {
    if (typeof createImageBitmap !== 'function' || typeof OffscreenCanvas !== 'function') {
      return { ok: false, reason: 'Local photo processing is unsupported in this browser.' };
    }
    bitmap = await createImageBitmap(file);
    const { width, height } = bitmap;
    // Never resample the photograph just to pass segmentation: retain actual decoded pixels.
    if (width < 64 || height < 64 || width * height > 2_100_000) {
      return { ok: false, reason: 'Local cutouts require a photo of 64 pixels or more per side and at most 2.1 megapixels.' };
    }
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return { ok: false, reason: 'Local photo canvas is unavailable.' };
    context.drawImage(bitmap, 0, 0);
    return isolateCoin(context.getImageData(0, 0, width, height).data, width, height);
  } catch {
    return { ok: false, reason: 'Could not decode or isolate this photograph locally.' };
  } finally {
    bitmap?.close();
  }
}
scope.onmessage = ({ data }) => {
  void processPhoto(data.file).then(result => {
    scope.postMessage(result, result.ok ? [result.pixels.buffer as ArrayBuffer] : []);
  });
};
