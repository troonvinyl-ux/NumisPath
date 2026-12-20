// One source of truth: never copy the segmentation algorithm into a worker.
export { detectCoinFence as detectFrozenCoinFence, cutoutFromFence, removeCoinBackground } from './removeCoinBackground';
export type { RawImageBuffer, Point, CoinRemovalResult } from './removeCoinBackground';
import type { Point } from './removeCoinBackground';
export interface ExactCutoutResult {
  imageId: string;
  width: number;
  height: number;
  rgba: Uint8ClampedArray;
  croppedPolygon: Point[];
  croppedCentroid: Point;
}
