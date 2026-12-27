import { asRecord, COIN_CANVAS_VERSION } from '@swish/lib/itemPhotos';
import { usableNumisEdge } from '@swish/lib/numisEdgeContract';
/** Must agree with the version in the shared SWISH image worker. */
export const COIN_SNAP_VERSION = COIN_CANVAS_VERSION;
export interface CoinStudioResponse { status?: string; presentationVersion?: string; pairKey?: string; faces?: unknown[]; warnings?: string[]; }
export interface CoinPhotoPreparation { prepared: boolean; photos: string[]; warnings: string[]; item?: Record<string, unknown>; }
/** Only two provenance-verified NumisEdge faces from one server-selected production build. */
export function verifiedCoinStudioPair(value: unknown, originals: string[]): Record<string, unknown>[] | null {
  const response = asRecord(value);
  if (response.status !== 'ready' || !Array.isArray(response.faces) || response.faces.length !== 2 || originals.length !== 2 || new Set(originals).size !== 2) return null;
  const faces = response.faces.map(asRecord);
  return faces.every((face, index) => usableNumisEdge(face) && face.originalUri === originals[index] && face.side === (index === 0 ? 'obverse' : 'reverse') && face.engineVersion === faces[0].engineVersion && face.engineBuildHash === faces[0].engineBuildHash) ? faces : null;
}
export function coinStudioSelection(originals: string[], entries: Record<string, unknown>[]): string[] {
  return originals.map(original => { const studio = entries.find(entry => entry.originalUri === original); return studio && usableNumisEdge(studio) ? String(studio.transparentUri) : original; });
}
