import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { boundedCameraZoom, cameraCapabilities, DIGITAL_CAMERA_ZOOM } from '@/lib/cameraZoom';
import type { CaptureCameraSettings } from '@/types/camera';
/** Retain requested capture resolution and other active camera controls when changing one. */
function applyCameraControl(track: MediaStreamTrack, patch: MediaTrackConstraintSet) {
  let existing: MediaTrackConstraints = {};
  try { existing = track.getConstraints(); } catch { /* older browser; use the supported adjustment */ }
  const { advanced = [], ...basic } = existing;
  const keys = Object.keys(patch);
  for (const key of keys) delete (basic as Record<string, unknown>)[key];
  const previous = advanced.map(entry => {
    const retained = { ...entry };
    for (const key of keys) delete (retained as Record<string, unknown>)[key];
    return retained;
  }).filter(entry => Object.keys(entry).length > 0);
  return track.applyConstraints({ ...basic, advanced: [...previous, patch] });
}
export function useCameraAdjustments(track: MediaStreamTrack | null, startupZoom?: number) {
  const capabilities = useMemo(() => cameraCapabilities(track), [track]);
  const current = useRef(track); current.current = track;
  const worker = useRef<MediaStreamTrack | null>(null), queued = useRef<number | null>(null);
  const digitalMode = useRef(!capabilities.zoom);
  const [zoom, setZoom] = useState(startupZoom ?? 1), [digital, setDigital] = useState(!capabilities.zoom), [zoomBusy, setZoomBusy] = useState(false);
  const [torch, setTorch] = useState(false), [focusBusy, setFocusBusy] = useState(false), [focusMode, setFocusMode] = useState('device');
  const [notice, setNotice] = useState('');
  const range = !digital && capabilities.zoom ? capabilities.zoom : DIGITAL_CAMERA_ZOOM;
  const focusSupported = Boolean(capabilities.focusMode?.some(mode => ['continuous', 'single-shot'].includes(mode)));
  const focus = useCallback(async () => {
    if (!track || track.readyState !== 'live') return;
    const mode = capabilities.focusMode?.includes('continuous') ? 'continuous' : capabilities.focusMode?.includes('single-shot') ? 'single-shot' : null;
    if (!mode) return;
    setFocusBusy(true);
    try {
      await applyCameraControl(track, { focusMode: mode } as MediaTrackConstraintSet);
      if (current.current === track) {
        const applied = (track.getSettings() as CaptureCameraSettings).focusMode;
        setFocusMode(applied === mode ? mode : applied ? 'device' : 'requested');
        if (applied && applied !== mode) setNotice('Autofocus was not applied. Move farther away or use the device camera for its own focus controls.');
      }
    } catch { if (current.current === track) { setFocusMode('device'); setNotice('Browser focus control unavailable. Move farther away and use zoom if the coin is blurred.'); } }
    finally { if (current.current === track) setFocusBusy(false); }
  }, [track, capabilities]);
  const setCameraZoom = useCallback(async (value: number) => {
    if (!track || track.readyState !== 'live') return;
    // Use the track's mode, not a stale React state value from the previous stream.
    if (digitalMode.current || !capabilities.zoom) { setZoom(boundedCameraZoom(value, DIGITAL_CAMERA_ZOOM)); return; }
    const hardwareRange = capabilities.zoom;
    queued.current = value;
    if (worker.current === track) return;
    worker.current = track; setZoomBusy(true);
    let lastTarget = value;
    try {
      while (queued.current !== null && current.current === track && track.readyState === 'live') {
        lastTarget = queued.current; queued.current = null;
        const target = boundedCameraZoom(lastTarget, hardwareRange);
        await applyCameraControl(track, { zoom: target } as MediaTrackConstraintSet);
        if (current.current === track) {
          const applied = (track.getSettings() as CaptureCameraSettings).zoom;
          if (typeof applied !== 'number' || !Number.isFinite(applied) || Math.abs(applied - target) > Math.max(hardwareRange.step, 0.05)) throw new Error('Camera zoom was not confirmed.');
          setZoom(boundedCameraZoom(applied, hardwareRange));
        }
      }
    } catch {
      if (current.current === track) {
        const failedTarget = queued.current ?? lastTarget;
        queued.current = null; digitalMode.current = true; setDigital(true);
        // Keep the requested starting magnification when hardware zoom is refused.
        // If the device did partly zoom, avoid applying the whole magnification twice.
        let applied = 1;
        try {
          const actual = (track.getSettings() as CaptureCameraSettings).zoom;
          if (typeof actual === 'number' && Number.isFinite(actual) && actual > 0) applied = actual;
        } catch { /* use the current unconfirmed view */ }
        setZoom(startupZoom === undefined ? 1 : boundedCameraZoom(failedTarget / applied, DIGITAL_CAMERA_ZOOM));
        setNotice('Camera zoom could not be confirmed. Digital preview magnifies the current camera view but adds no photographic detail.');
      }
    } finally {
      if (worker.current === track) worker.current = null;
      if (current.current === track) setZoomBusy(false);
    }
  }, [track, capabilities, startupZoom]);
  useEffect(() => {
    current.current = track;
    queued.current = null; setZoomBusy(false); setFocusBusy(false); setTorch(false); setNotice(''); setFocusMode('device');
    const settings = track?.getSettings() as CaptureCameraSettings | undefined;
    digitalMode.current = !capabilities.zoom;
    setDigital(digitalMode.current);
    setZoom(capabilities.zoom ? boundedCameraZoom(settings?.zoom ?? capabilities.zoom.min, capabilities.zoom) : boundedCameraZoom(startupZoom ?? 1, DIGITAL_CAMERA_ZOOM));
    let cancelled = false;
    const initialise = async () => {
      // A new coin camera starts at 3× (or its closest supported hardware setting),
      // independently of the optional live coin detector. Apply zoom before autofocus.
      if (track && capabilities.zoom && startupZoom !== undefined) await setCameraZoom(startupZoom);
      if (!cancelled && current.current === track) await focus();
    };
    void initialise();
    return () => { cancelled = true; if (current.current === track) current.current = null; queued.current = null; };
  }, [track, capabilities, focus, setCameraZoom, startupZoom]);
  const adjust = useCallback(async (value: { zoom?: number; torch?: boolean }) => {
    if (value.zoom !== undefined) await setCameraZoom(value.zoom);
    if (value.torch === undefined || !track || !capabilities.torch) return;
    try {
      await applyCameraControl(track, { torch: value.torch } as MediaTrackConstraintSet);
      if (current.current === track) setTorch(value.torch);
    } catch { if (current.current === track) setNotice('Camera light is unavailable. Use even lighting without glare.'); }
  }, [track, capabilities, setCameraZoom]);
  return { capabilities, zoom, digitalZoom: digital ? zoom : 1, zoomRange: range, zoomKind: digital ? 'digital' as const : 'hardware' as const, zoomBusy, torch, focusBusy, focusMode, focusSupported, notice, adjust, focus };
}
