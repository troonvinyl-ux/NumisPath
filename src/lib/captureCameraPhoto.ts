import { cameraCrop, cameraPhotoCrop } from '@/lib/cameraZoom';
import { cameraPhotoCanvas, cameraCanvasBlob, readCameraPhoto } from '@/lib/cameraPhotoCanvas';
import { takeCameraStill } from '@/lib/cameraStill';
import type { CameraPhotoResult } from '@/types/camera';
function photoFile(blob: Blob): File {
  const type = blob.type || 'image/jpeg';
  const extensions: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif', 'image/heic': 'heic', 'image/heif': 'heif' };
  const extension = extensions[type] || 'img';
  return new File([blob], `swish-${Date.now()}.${extension}`, { type });
}
/** Tiny readback detects blank sensor/preview frames without cropping or
 * recompressing the original. Dark coins still pass if any visible pixels
 * are present. Never treat absent alpha or an all-black frame as evidence. */
export function hasVisibleCameraPixels(source: CanvasImageSource): boolean {
  const probe = document.createElement('canvas');
  probe.width = 32; probe.height = 32;
  try {
    const ctx = probe.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Camera frame could not be checked. Try again.');
    ctx.drawImage(source, 0, 0, 32, 32);
    const pixels = ctx.getImageData(0, 0, 32, 32).data;
    let visible = 0;
    for (let p=0; p<pixels.length; p+=4) {
      if (pixels[p+3] > 0 && Math.max(pixels[p],pixels[p+1],pixels[p+2]) > 12) visible++;
    }
    return visible >= 4;
  } finally { probe.width = 1; probe.height = 1; }
}
/** The canvas fallback is a shutter-time snapshot, not a later frame after a failed still request. */
export async function captureCameraPhoto(video: HTMLVideoElement, track: MediaStreamTrack, zoom: number, isCurrent: (track: MediaStreamTrack) => boolean, useStill = true, preserveOriginal = false): Promise<CameraPhotoResult> {
  const width = video.videoWidth, height = video.videoHeight;
  if (!width || !height || (preserveOriginal && video.readyState < 2)) throw new Error('Wait for a visible camera preview, then try again.');
  // The coin scanner keeps the entire intrinsic sensor frame. Digital zoom is a preview aid only.
  const fallback = cameraPhotoCanvas(video, cameraCrop(width, height, preserveOriginal ? 1 : zoom));
  try {
    const blob = useStill ? await takeCameraStill(track) : null;
    if (!isCurrent(track)) throw new Error('Camera changed or closed. Reopen it and capture again.');
    if (blob) {
      try {
        const decoded = await readCameraPhoto(blob);
        try {
          if (!isCurrent(track)) throw new Error('Camera changed or closed. Capture again.');
          const image = decoded.image;
          if (preserveOriginal && image.naturalWidth * image.naturalHeight >= fallback.width * fallback.height && image.naturalWidth * image.naturalHeight <= 13_000_000) {
            if (!hasVisibleCameraPixels(image)) throw new Error('Blank camera still.');
            return { file: photoFile(blob), method: 'still', width: image.naturalWidth, height: image.naturalHeight };
          }
          if (preserveOriginal) throw new Error('Sensor still did not provide a usable higher-resolution original.');
          const crop = cameraPhotoCrop(image.naturalWidth, image.naturalHeight, width, height, zoom);
          if (crop.x === 0 && crop.y === 0 && crop.width === image.naturalWidth && crop.height === image.naturalHeight) {
            return { file: photoFile(blob), method: 'still', width: image.naturalWidth, height: image.naturalHeight };
          }
          const canvas = cameraPhotoCanvas(image, crop), output = await cameraCanvasBlob(canvas);
          if (!isCurrent(track)) throw new Error('Camera changed or closed. Capture again.');
          return { file: photoFile(output), method: 'still', width: canvas.width, height: canvas.height };
        } finally { decoded.release(); }
      } catch { /* Expected unsupported still decoding: retain the shutter-time frame. */ }
    }
    if (!isCurrent(track)) throw new Error('Camera changed or closed. Capture again.');
    if (preserveOriginal && !hasVisibleCameraPixels(fallback)) throw new Error('Camera captured a black or empty frame. Keep the coin visible and tap the shutter again, or use Device camera.');
    const output = await cameraCanvasBlob(fallback);
    if (!isCurrent(track)) throw new Error('Camera changed or closed. Capture again.');
    return { file: photoFile(output), method: 'frame', width: fallback.width, height: fallback.height };
  } finally { fallback.width = 1; fallback.height = 1; }
}
