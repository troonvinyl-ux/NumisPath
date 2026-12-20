import type { ExactCutoutResult } from '@/lib/pixelhoover/frozenCoinEngine';
export function paintExactCutout(canvas: HTMLCanvasElement, cutout: ExactCutoutResult) {
 canvas.width = cutout.width; canvas.height = cutout.height;
 const ctx = canvas.getContext('2d');
 if (!ctx) throw new Error('Coin canvas unavailable.');
 const data = ctx.createImageData(cutout.width, cutout.height);
 data.data.set(cutout.rgba); ctx.putImageData(data, 0, 0); ctx.imageSmoothingEnabled = false;
}
/** PNG only: browser WebP quality=1 is not a lossless encoding guarantee. */
export function exportExactCutoutBlob(cutout: ExactCutoutResult): Promise<Blob> {
 return new Promise((resolve, reject) => {
  const canvas = document.createElement('canvas');
  const release = () => { canvas.width = 1; canvas.height = 1; };
  try {
   paintExactCutout(canvas, cutout);
   canvas.toBlob(blob => {
    release();
    if (blob && blob.type === 'image/png') resolve(blob);
    else reject(new Error('PNG export failed.'));
   }, 'image/png');
  } catch (error) { release(); reject(error); }
 });
}
