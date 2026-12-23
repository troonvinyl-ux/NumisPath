import { decodePhotoImage } from '@/lib/decodePhotoImage';
import type { LocalCoinAttempt } from '@/types/localCoinPhoto';
type PreparedPhoto = Extract<LocalCoinAttempt, { status: 'ready' }>;
const encodePng = (canvas: HTMLCanvasElement): Promise<Blob> => new Promise((resolve, reject) => {
 const timer = setTimeout(() => reject(new Error('PNG export timed out. Retry saving the photo.')), 15000);
 try { canvas.toBlob(blob => { clearTimeout(timer); if (blob?.size) resolve(blob); else reject(new Error('PNG export failed. Retry saving the photo.')); }, 'image/png'); }
 catch(error) { clearTimeout(timer); reject(error instanceof Error ? error : new Error('PNG export failed. Retry saving the photo.')); }
});
/** DOM decoding avoids platform-specific bitmap failures; opaque source RGB is not recoloured. */
export async function whiteCanvasPng(photo: PreparedPhoto): Promise<Blob> {
 const decoded = await decodePhotoImage(photo.blob), canvas = document.createElement('canvas');
 try {
  if (decoded.width !== photo.width || decoded.height !== photo.height || decoded.width !== decoded.height) throw new Error('Prepared coin canvas dimensions changed.');
  canvas.width = decoded.width; canvas.height = decoded.height;
  const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('White canvas unavailable.');
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.drawImage(decoded.image, 0, 0);
  return await encodePng(canvas);
 } finally { decoded.release(); canvas.width = 1; canvas.height = 1; }
}
/** Optional small browsing derivative; full-resolution processed PNG stays unchanged. */
export async function thumbnailPng(photo: PreparedPhoto): Promise<Blob> {
 const decoded = await decodePhotoImage(photo.blob), canvas = document.createElement('canvas');
 try {
  const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Thumbnail canvas unavailable.');
  for (const maxSide of [256, 192, 128]) {
   const scale = Math.min(1, maxSide / Math.max(decoded.width, decoded.height));
   canvas.width = Math.max(1, Math.round(decoded.width * scale)); canvas.height = Math.max(1, Math.round(decoded.height * scale));
   ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.drawImage(decoded.image, 0, 0, canvas.width, canvas.height);
   const blob = await encodePng(canvas); if (blob.size <= 100 * 1024 || maxSide === 128) return blob;
  }
  throw new Error('Thumbnail PNG unavailable.');
 } finally { decoded.release(); canvas.width = 1; canvas.height = 1; }
}
