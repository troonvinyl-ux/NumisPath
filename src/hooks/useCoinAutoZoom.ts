import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { boundedCameraZoom } from '@/lib/cameraZoom';
import { coinFrameStable, coinFrameZoom, detectCoinFrame } from '@/lib/coinAutoFraming';
import type { CoinFrame } from '@/lib/coinAutoFraming';
import type { CameraRange } from '@/types/camera';

interface Input {
  video: RefObject<HTMLVideoElement | null>;
  track: MediaStreamTrack | null;
  running: boolean;
  zoom: number;
  zoomKind: 'hardware' | 'digital';
  zoomRange: CameraRange;
  zoomBusy: boolean;
  focusBusy: boolean;
  captureInFlight: RefObject<boolean>;
  adjust: (value: { zoom?: number }) => Promise<void>;
}

/** Inspect small live preview frames, only in coin mode. Never auto-capture. */
export function useCoinAutoZoom(input: Input, coin: boolean) {
  // Fixed startup magnification is the default; adaptive framing is opt-in.
  const [enabled, setEnabled] = useState(false), enabledRef = useRef(false);
  const [status, setStatus] = useState('Manual zoom');
  const latest = useRef(input); latest.current = input;
  const autoZoomBusy = useRef(false);
  const setAutoZoomEnabled = useCallback((value: boolean) => {
    enabledRef.current = value; setEnabled(value); setStatus(value ? 'Find coin' : 'Manual zoom');
  }, []);
  useEffect(() => {
    if (!coin || !enabled || !input.running || !input.track) return;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    let last: CoinFrame | null = null, stable = 0, misses = 0, lastAdjustment = 0, automaticallyZoomed = input.zoom > Math.max(input.zoomRange.min, 1) + input.zoomRange.step / 2;
    let stopped = false;
    const adjust = (target: number) => {
      const current = latest.current;
      const bounded = boundedCameraZoom(target, current.zoomRange);
      if (Math.abs(bounded - current.zoom) < current.zoomRange.step * .5 || autoZoomBusy.current) return;
      lastAdjustment = performance.now(); stable = 0; last = null;
      automaticallyZoomed = bounded > Math.max(current.zoomRange.min, 1) + current.zoomRange.step / 2;
      autoZoomBusy.current = true;
      void current.adjust({ zoom: bounded }).catch(() => {}).finally(() => { autoZoomBusy.current = false; });
    };
    const inspect = () => {
      const current = latest.current, element = current.video.current;
      if (stopped || !enabledRef.current || !current.running || current.track !== input.track || current.track?.readyState !== 'live' || current.captureInFlight.current || current.zoomBusy || current.focusBusy || autoZoomBusy.current || document.hidden || !element || element.readyState < 2 || !element.videoWidth || !element.videoHeight) return;
      const elapsed = performance.now() - lastAdjustment;
      if (lastAdjustment && elapsed < 800) return;
      try {
        const scale = 144 / Math.max(element.videoWidth, element.videoHeight);
        const w = Math.max(1, Math.round(element.videoWidth * scale)), h = Math.max(1, Math.round(element.videoHeight * scale));
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; last = null; stable = 0; }
        ctx.drawImage(element, 0, 0, w, h);
        const frame = detectCoinFrame(ctx.getImageData(0, 0, w, h).data, w, h);
        if (!frame) {
          last = null; stable = 0; misses++;
          setStatus('Find coin · show full rim');
          // Recover the full view if a previously auto-zoomed coin disappears.
          if (misses >= 5 && automaticallyZoomed && current.zoom > Math.max(1,current.zoomRange.min) + current.zoomRange.step / 2) {
            adjust(Math.max(1, current.zoomRange.min, current.zoom / 1.35)); misses = 0;
          }
          return;
        }
        misses = 0;
        stable = last && coinFrameStable(last, frame, Math.min(w,h)) ? stable + 1 : 1;
        last = frame;
        const { ratio, centered } = coinFrameZoom(frame,w,h);
        if (!centered) {
          setStatus('Centre coin in guide');
          const safe = current.zoomKind === 'hardware' ? current.zoom * ratio : ratio;
          if (stable >= 3 && safe < current.zoom * .88) adjust(Math.max(safe, current.zoom / 1.35));
          return;
        }
        if (stable < 3) { setStatus('Hold coin steady'); return; }
        const target = current.zoomKind === 'hardware' ? current.zoom * ratio : ratio;
        const bounded = boundedCameraZoom(target,current.zoomRange);
        const relative = bounded / current.zoom;
        if (relative > 1.12 || relative < .88) {
          setStatus('Framing coin…');
          adjust(Math.max(current.zoom/1.35, Math.min(current.zoom*1.35, bounded)));
        } else {
          setStatus(ratio < .84 && bounded <= current.zoomRange.min + current.zoomRange.step/2 ? 'Move back · show full rim' : current.zoomKind === 'digital' && ratio > 1.25 ? 'Preview only · move closer for detail' : current.zoomKind === 'hardware' && ratio > 1.18 && bounded >= current.zoomRange.max - current.zoomRange.step/2 ? 'Move closer for detail' : 'Coin framed · check focus');
        }
      } catch { last = null; stable = 0; setStatus('Frame coin in guide'); }
    };
    const timer = window.setInterval(inspect, 350);
    return () => { stopped = true; window.clearInterval(timer); };
  }, [coin, enabled, input.running, input.track]);
  return { autoZoomEnabled: coin && enabled, setAutoZoomEnabled, autoZoomStatus: status, autoZoomBusy };
}
