import { useCallback, useRef, useState } from 'react';
import { useCameraStream } from '@/hooks/useCameraStream';
import { useCameraAdjustments } from '@/hooks/useCameraAdjustments';
import { useCoinAutoZoom } from '@/hooks/useCoinAutoZoom';
import { COIN_CAMERA_START_ZOOM } from '@/lib/cameraZoom';
import { cameraStillConstructor } from '@/lib/cameraStill';
import { captureCameraPhoto } from '@/lib/captureCameraPhoto';
import type { CameraPhotoResult } from '@/types/camera';
export function useCaptureCamera(preserveOriginal = false, precision = false, intelligent = false) {
  const camera = useCameraStream(), adjustments = useCameraAdjustments(camera.track, precision || intelligent ? 1 : preserveOriginal ? COIN_CAMERA_START_ZOOM : undefined);
  const failedStill = useRef<MediaStreamTrack | null>(null), captureInFlight = useRef(false);
  const { autoZoomBusy, ...autoZoom } = useCoinAutoZoom({ ...adjustments, video: camera.video, track: camera.track, running: camera.active && camera.ready && !camera.starting, captureInFlight }, preserveOriginal && !precision && !intelligent);
  const { setAutoZoomEnabled } = autoZoom;
  const adjust = useCallback(async (value: { zoom?: number; torch?: boolean }) => {
    if (value.zoom !== undefined && captureInFlight.current) return;
    if (preserveOriginal && value.zoom !== undefined) setAutoZoomEnabled(false);
    return adjustments.adjust(value);
  }, [preserveOriginal, setAutoZoomEnabled, adjustments.adjust]);
  const [photoResult, setPhotoResult] = useState<Omit<CameraPhotoResult, 'file'> | null>(null);
  const stillAvailable = Boolean(camera.track && cameraStillConstructor() && failedStill.current !== camera.track);
  const { video, ready, track, isCurrent } = camera;
  const capture = useCallback(async (): Promise<File> => {
    const element = video.current;
    if (!element || !ready || !element.videoWidth || !element.videoHeight || !track || !isCurrent(track)) throw new Error('Wait for the camera preview, or use the device camera below.');
    if (adjustments.zoomBusy || adjustments.focusBusy || autoZoomBusy.current || captureInFlight.current) throw new Error('Wait for camera zoom and focus to finish.');
    captureInFlight.current = true;
    try {
      const result = await captureCameraPhoto(element, track, adjustments.digitalZoom, isCurrent, stillAvailable, preserveOriginal);
      if (!isCurrent(track)) throw new Error('Camera changed or closed. Capture again.');
      if (stillAvailable && result.method === 'frame') failedStill.current = track;
      setPhotoResult({ method: result.method, width: result.width, height: result.height });
      console.log('[SWISH camera] Photo source and resolution', result.method, result.width, result.height);
      return result.file;
    } finally { captureInFlight.current = false; }
  }, [video, ready, track, isCurrent, adjustments.digitalZoom, adjustments.zoomBusy, adjustments.focusBusy, stillAvailable, preserveOriginal, autoZoomBusy]);
  return { ...camera, capture, stillAvailable, photoResult, ...adjustments, ...autoZoom, adjust };
}
