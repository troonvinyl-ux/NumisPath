import type { ExactCutoutResult } from '@/lib/pixelhoover/frozenCoinEngine';
export interface FrozenHooverProcessed { cutout: ExactCutoutResult; durationMs: number }
export interface FrozenHooverItem {
 id: string;
 name: string;
 status: 'queued' | 'processing' | 'ready' | 'error' | 'cancelled';
 cutout?: ExactCutoutResult;
 durationMs?: number;
 error?: string;
}
export const MAX_FROZEN_HOOVER_PHOTOS = 8;
