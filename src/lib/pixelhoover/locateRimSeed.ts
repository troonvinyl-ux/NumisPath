import { borderLab, labDifference } from '@/lib/pixelhoover/lab';
import { centralComponent, externalContour } from '@/lib/pixelhoover/contours';
import { closeMask, gaussian, otsu } from '@/lib/pixelhoover/morphology';
import { polygonCentroid } from '@/lib/pixelhoover/polygon';
import type { Point, RawImageBuffer } from '@/lib/pixelhoover/removeCoinBackground';
export interface RimSeed { originalPolygon: Point[]; originalCentroid: Point }
/** Independent material-region seed when reverse relief biases the gradient-voting detector.
 * This is only a search proposal: seven-fold recovery must still observe the actual rim. */
export function locateRimSeed(original: RawImageBuffer): RimSeed | undefined {
 const scale = Math.min(1, 384 / Math.max(original.width, original.height));
 const width = Math.round(original.width * scale), height = Math.round(original.height * scale);
 const data = new Uint8ClampedArray(width * height * 4);
 for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
  const sx = Math.min(original.width - 1, Math.floor((x + .5) * original.width / width));
  const sy = Math.min(original.height - 1, Math.floor((y + .5) * original.height / height));
  data.set(original.data.subarray((sy * original.width + sx) * 4, (sy * original.width + sx) * 4 + 4), (y * width + x) * 4);
 }
 const image = { width, height, data }, signal = labDifference(image, borderLab(image));
 if (signal.range < 5) return;
 const threshold = otsu(gaussian(signal.values, width, height), signal.range);
 if (threshold.separation < .55) return;
 const component = centralComponent(closeMask(threshold.mask, width, height), width, height);
 const polygon = externalContour(component.mask, width, height), center = polygonCentroid(polygon);
 return {
  originalPolygon: polygon.map(p => ({ x: p.x * original.width / width, y: p.y * original.height / height })),
  originalCentroid: { x: center.x * original.width / width, y: center.y * original.height / height },
 };
}
