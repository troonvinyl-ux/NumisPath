export interface CoinMaskReady {
  ok: true;
  pixels: Uint8ClampedArray;
  width: number;
  height: number;
  bounds: { left: number; top: number; right: number; bottom: number };
  offset: { x: number; y: number };
}
export interface CoinMaskFallback { ok: false; reason: string }
export type CoinMaskResult = CoinMaskReady | CoinMaskFallback;
export interface LocalCoinRequest { file: Blob }
export type LocalCoinAttempt =
  | { status: 'ready'; url: string; width: number; height: number }
  | { status: 'fallback'; message: string };
