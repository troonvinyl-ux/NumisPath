/** Lightweight preview-only framing detector. Never reads or alters a captured original. */
export interface CoinFrame {
  x: number; y: number; width: number; height: number; size: number;
}

/** Find one compact, fully visible foreground object against a reasonably plain background.
 * Conservative by design: uncertain scenes leave camera zoom unchanged.
 */
export function detectCoinFrame(data: Uint8ClampedArray, width: number, height: number): CoinFrame | null {
  const short = Math.min(width, height);
  if (short < 24 || data.length < width * height * 4) return null;
  const median = (values: number[]) => { values.sort((a,b) => a-b); return values[Math.floor(values.length / 2)]; };
  const border: number[] = [];
  const margin = Math.max(2, Math.round(short * .035));
  for (let y = 0; y < height; y += 3) for (let x = 0; x < width; x += 3) {
    if (x < margin || y < margin || x >= width - margin || y >= height - margin) border.push((y * width + x) * 4);
  }
  const r = median(border.map(i => data[i])), g = median(border.map(i => data[i+1])), b = median(border.map(i => data[i+2]));
  const difference = (i: number) => Math.hypot(data[i]-r, data[i+1]-g, data[i+2]-b);
  const noise = border.map(difference).sort((a,b) => a-b);
  const backgroundNoise = noise[Math.floor(noise.length * .85)];
  if (backgroundNoise > 65) return null;
  const threshold = Math.max(30, backgroundNoise + 24);
  const mask = new Uint8Array(width * height), queue = new Int32Array(mask.length);
  for (let i = 0; i < mask.length; i++) if (difference(i * 4) >= threshold) mask[i] = 1;
  const candidates: Array<CoinFrame & { area: number }> = [];
  let clipped = false;
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue;
    let count = 1, cursor = 0, left = width, right = 0, top = height, bottom = 0;
    queue[0] = i; mask[i] = 0;
    while (cursor < count) {
      const p = queue[cursor++], x = p % width, y = Math.floor(p / width);
      left = Math.min(left,x); right = Math.max(right,x); top = Math.min(top,y); bottom = Math.max(bottom,y);
      if (x > 0 && mask[p-1]) { mask[p-1] = 0; queue[count++] = p-1; }
      if (x < width-1 && mask[p+1]) { mask[p+1] = 0; queue[count++] = p+1; }
      if (y > 0 && mask[p-width]) { mask[p-width] = 0; queue[count++] = p-width; }
      if (y < height-1 && mask[p+width]) { mask[p+width] = 0; queue[count++] = p+width; }
    }
    if (count < short * short * .009) continue;
    const w = right-left+1, h = bottom-top+1, size = Math.max(w,h);
    if (left < margin || top < margin || right >= width-margin || bottom >= height-margin) { clipped = true; continue; }
    if (size < short * .11 || size > short * .95 || Math.min(w,h)/size < .58 || count/(w*h) < .48) continue;
    candidates.push({ x:(left+right+1)/2, y:(top+bottom+1)/2, width:w, height:h, size, area:count });
  }
  candidates.sort((a,b) => b.area-a.area);
  if (clipped || !candidates.length || (candidates[1] && candidates[1].area > candidates[0].area * .35)) return null;
  return candidates[0];
}

export function coinFrameStable(a: CoinFrame, b: CoinFrame, short: number): boolean {
  return Math.hypot(a.x-b.x, a.y-b.y) < short * .045 && Math.abs(a.size-b.size) < Math.max(short*.025, a.size*.11);
}

/** Leave a safety margin beyond the visible rim and never magnify an off-centre coin. */
export function coinFrameZoom(frame: CoinFrame, width: number, height: number): { ratio: number; centered: boolean } {
  const short = Math.min(width,height);
  const offsetX = Math.abs(frame.x-width/2), offsetY = Math.abs(frame.y-height/2);
  const centered = Math.hypot(offsetX,offsetY) < short * .12;
  const safeRatio = Math.min((width*.86)/(frame.width+2*offsetX), (height*.86)/(frame.height+2*offsetY));
  const guideRatio = short*.64 / frame.size;
  return { ratio: Math.min(centered ? guideRatio : 1, safeRatio), centered };
}
