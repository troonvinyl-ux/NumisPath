import type { CoinMaskResult, LocalCoinAttempt } from '@/types/localCoinPhoto';
export type { LocalCoinAttempt } from '@/types/localCoinPhoto';

// One private worker per attempt; no uploads, provider requests, persistence or retries.
export function prepareLocalCoin(file: Blob, signal: AbortSignal): Promise<LocalCoinAttempt> {
  const fallback = (reason: string): LocalCoinAttempt => ({ status: 'fallback', message: reason + ' Original retained.' });
  if (signal.aborted) return Promise.resolve(fallback('Photo preparation cancelled.'));
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 20 * 1024 * 1024) {
    return Promise.resolve(fallback('Choose a JPEG, PNG or WebP photograph up to 20 MB.'));
  }
  if (typeof Worker === 'undefined') return Promise.resolve(fallback('Local photo processing is unsupported in this browser.'));
  return new Promise(resolve => {
    let worker: Worker | undefined, timer: ReturnType<typeof setTimeout> | undefined;
    let completed = false;
    const finish = (result: LocalCoinAttempt) => {
      if (completed) { if (result.status === 'ready') URL.revokeObjectURL(result.url); return; }
      completed = true;
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      worker?.terminate();
      resolve(result);
    };
    const cancel = () => finish(fallback('Photo preparation cancelled.'));
    signal.addEventListener('abort', cancel, { once: true });
    try {
      worker = new Worker(new URL('./localCoinPhoto.worker.ts', import.meta.url), { type: 'module' });
      worker.onerror = () => finish(fallback('Local photo processing is unavailable.'));
      worker.onmessageerror = () => finish(fallback('Local photo output could not be read.'));
      worker.onmessage = ({ data }: MessageEvent<CoinMaskResult>) => {
        if (completed) return;
        if (data.ok === false) { finish(fallback(data.reason)); return; }
        try {
          const canvas = document.createElement('canvas');
          canvas.width = data.width; canvas.height = data.height;
          const context = canvas.getContext('2d');
          if (!context) { finish(fallback('Local photo canvas is unavailable.')); return; }
          const image = context.createImageData(data.width, data.height);
          image.data.set(data.pixels);
          context.putImageData(image, 0, 0);
          // Native-size transparent PNG. No relighting, rim reconstruction or generated detail.
          canvas.toBlob(blob => {
            if (completed) return;
            if (!blob || signal.aborted) { finish(fallback('Local PNG could not be prepared.')); return; }
            finish({ status: 'ready', url: URL.createObjectURL(blob), width: data.width, height: data.height });
          }, 'image/png');
        } catch { finish(fallback('Local PNG could not be prepared.')); }
      };
      timer = setTimeout(() => finish(fallback('Local photo preparation timed out.')), 30_000);
      if (signal.aborted) { cancel(); return; }
      worker.postMessage({ file });
    } catch { finish(fallback('Local photo processing is unavailable.')); }
  });
}
