import { useEffect,useRef,useState,useCallback } from 'react';
import { captureStudioPhoto } from '@/lib/studioCameraCapture';
import { DIGITAL_ZOOM_RANGE, usableStudioZoom } from '@/lib/studioCameraGeometry';
import { toast } from 'sonner';
import { requestCameraStream,releaseCameraStream,cameraErrorMessage } from '@/lib/cameraStream';
import type { StudioCapabilities,StudioTrackSettings } from '@/types/studioCamera';
export function useStudioCamera(){
 const video=useRef<HTMLVideoElement>(null),stream=useRef<MediaStream|null>(null),generation=useRef(0),controller=useRef(new AbortController());
 const [ready,setReady]=useState(false),[error,setError]=useState(''),[caps,setCaps]=useState<StudioCapabilities>({}),[torch,setTorch]=useState(false),[zoom,setZoom]=useState(1),[starting,setStarting]=useState(false),[previewAspect,setPreviewAspect]=useState(4/3);
 const stop=useCallback(()=>{generation.current++;controller.current.abort();releaseCameraStream(stream.current);stream.current=null;setReady(false);setTorch(false);},[]);
 const start=useCallback(async()=>{
  const id=++generation.current;controller.current.abort();controller.current=new AbortController();releaseCameraStream(stream.current);stream.current=null;setReady(false);setCaps({});setError('');setStarting(true);
  if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia){setError('Use NumisPath over HTTPS, or choose Device camera / Upload.');setStarting(false);return;}
  const next=await requestCameraStream(navigator.mediaDevices,'environment').catch(e=>{if(id===generation.current){setError(cameraErrorMessage(e));setStarting(false);}return null;});if(!next)return;
  if(id!==generation.current){releaseCameraStream(next);return;}stream.current=next;
  const track=next.getVideoTracks()[0];if(!track){releaseCameraStream(next);setError('No video track is available. Use the device camera.');setStarting(false);return;}let capabilities:StudioCapabilities={};
  if(track?.getCapabilities)capabilities=await Promise.resolve().then(()=>track.getCapabilities() as StudioCapabilities).catch(()=>({}));
  if(id!==generation.current)return;const raw=capabilities;capabilities={...raw,torch:raw?.torch===true,zoom:usableStudioZoom(raw?.zoom)};setCaps(capabilities);setTorch(false);setZoom(capabilities.zoom?.min||1);
  if(capabilities.focusMode?.includes('continuous'))void track.applyConstraints({advanced:[{focusMode:'continuous'} as StudioTrackSettings]}).catch(()=>undefined);
  track.onended=()=>{if(id===generation.current){setError('Camera stopped. Retry or use your device camera.');setReady(false);}};
  if(video.current){video.current.srcObject=next;await video.current.play().catch(()=>{if(id===generation.current)setError('Tap Retry camera to start the preview.');});}
  if(id===generation.current)setStarting(false);
 },[]);
 useEffect(()=>{void start();const hidden=()=>{if(document.hidden){stop();setError('Camera paused while the page was hidden. Tap Retry camera.');}};document.addEventListener('visibilitychange',hidden);return()=>{stop();document.removeEventListener('visibilitychange',hidden);};},[start,stop]);
 const apply=async(settings:StudioTrackSettings)=>{const track=stream.current?.getVideoTracks()[0];if(!track)return false;const success=await track.applyConstraints({advanced:[settings]}).then(()=>true,()=>false);if(!success)toast.error('This camera could not apply the requested setting.');return success;};
 const toggleTorch=async()=>{const next=!torch;if(await apply({torch:next}))setTorch(next);};
 const changeZoom=async(value:number)=>{if(!Number.isFinite(value))return;const range=caps.zoom??DIGITAL_ZOOM_RANGE,bounded=Math.max(range.min,Math.min(range.max,value));if(!caps.zoom||await apply({zoom:bounded}))setZoom(bounded);};
 const capture=async():Promise<File>=>{
  const v=video.current,track=stream.current?.getVideoTracks()[0];if(!v||!ready||!track)throw new Error('Wait for a usable camera frame.');
  return captureStudioPhoto(v,track,caps.zoom?1:zoom,controller.current.signal);
 };
 const frameReady=()=>{const v=video.current;if(v?.videoWidth&&v.videoHeight){setPreviewAspect(v.videoWidth/v.videoHeight);setReady(true);}};
 return {video,ready,setReady:frameReady,error,caps,torch,zoom,starting,start,stop,capture,toggleTorch,changeZoom,previewAspect,zoomRange:caps.zoom??DIGITAL_ZOOM_RANGE,digitalZoom:caps.zoom?1:zoom};
}
