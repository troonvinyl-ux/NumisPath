export interface CoinMaskReady {
  ok: true;
  pixels: Uint8ClampedArray;
  width: number;
  height: number;
  bounds: { left: number; top: number; right: number; bottom: number };
  offset: { x: number; y: number };
  version?: string;
  warnings?: string[];
  // Only present for the exact 2.0.0 frozen polygon, never the legacy fallback.
  geometry?: { croppedPolygon: {x:number;y:number}[]; croppedCentroid: {x:number;y:number} };
}
export interface CoinMaskFallback { ok: false; reason: string }
export type CoinMaskResult = CoinMaskReady | CoinMaskFallback;
export interface LocalCoinRequest { pixels: Uint8ClampedArray; width: number; height: number }
export type LocalCoinAttempt =
  | { status: 'ready'; url: string; blob: Blob; width: number; height: number; version: string; warnings: string[] }
  | { status: 'fallback'; message: string };

