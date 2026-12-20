import { useEffect,useRef,useState,useCallback } from 'react';
import { captureStudioPhoto } from '@/lib/studioCameraCapture';
import { DIGITAL_ZOOM_RANGE, usableStudioZoom } from '@/lib/studioCameraGeometry';
import { toast } from 'sonner';
import { requestCameraStream,releaseCameraStream,cameraErrorMessage } from '@/lib/cameraStream';
import type { StudioCapabilities,StudioTrackSettings } from '@/types/studioCamera';
export function useStudioCamera(){
 const video=useRef<HTMLVideoElement>(null),stream=useRef<MediaStream|null>(null),generation=useRef(0),controller=useRef(new AbortController());
 const [ready,setReady]=useState(false),[error,setError]=useState(''),[caps,setCaps]=useState<StudioCapabilities>({}),[torch,setTorch]=useState(false),[zoom,setZoom]=useState(1),[starting,setStarting]=useState(false),[previewAspect,setPreviewAspect]=useState(4/3);
 const stop=useCallback(()=>{generation.current++;controller.current.abort();releaseCameraStream(stream.current);stream.current=null;if(video.current)video.current.srcObject=null;setReady(false);setStarting(false);setTorch(false);setCaps({});setZoom(1);},[]);
 const start=useCallback(async()=>{
  const id=++generation.current;controller.current.abort();controller.current=new AbortController();releaseCameraStream(stream.current);stream.current=null;if(video.current)video.current.srcObject=null;setReady(false);setCaps({});setTorch(false);setZoom(1);setError('');setStarting(true);
  if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia){setError('Use NumisPath over HTTPS, or choose Device camera / Upload.');setStarting(false);return;}
  const next=await requestCameraStream(navigator.mediaDevices,'environment').catch(e=>{if(id===generation.current){setError(cameraErrorMessage(e));setStarting(false);}return null;});if(!next)return;
  if(id!==generation.current){releaseCameraStream(next);return;}stream.current=next;
  const track=next.getVideoTracks()[0];if(!track){releaseCameraStream(next);stream.current=null;setError('No video track is available. Use the device camera.');setStarting(false);return;}let capabilities:StudioCapabilities={};
  if(track?.getCapabilities)capabilities=await Promise.resolve().then(()=>track.getCapabilities() as StudioCapabilities).catch(()=>({}));
  if(id!==generation.current)return;const raw=capabilities;capabilities={...raw,torch:raw?.torch===true,zoom:usableStudioZoom(raw?.zoom)};setCaps(capabilities);setTorch(false);setZoom(capabilities.zoom?.min||1);
  if(capabilities.focusMode?.includes('continuous'))void track.applyConstraints({advanced:[{focusMode:'continuous'} as StudioTrackSettings]}).catch(()=>undefined);
  track.onended=()=>{if(id===generation.current){setError('Camera stopped. Retry or use your device camera.');setReady(false);}};
  if(video.current){video.current.srcObject=next;await video.current.play().catch(()=>{if(id===generation.current)setError('Tap Retry camera to start the preview.');});}
  if(id===generation.current)setStarting(false);
 },[]);
 useEffect(()=>{void start();const hidden=()=>{if(document.hidden){stop();setError('Camera paused while the page was hidden. Tap Retry camera.');}};document.addEventListener('visibilitychange',hidden);return()=>{stop();document.removeEventListener('visibilitychange',hidden);};},[start,stop]);
 const settingGeneration=useRef({torch:0,zoom:0});
 const apply=async(settings:StudioTrackSettings)=>{const track=stream.current?.getVideoTracks()[0],id=generation.current;if(!track||track.readyState!=='live')return false;const success=await track.applyConstraints({advanced:[settings]}).then(()=>true,()=>false);if(id!==generation.current||stream.current?.getVideoTracks()[0]!==track)return false;if(!success)toast.error('This camera could not apply the requested setting.');return success;};
 const toggleTorch=async()=>{if(!caps.torch)return;const request=++settingGeneration.current.torch,next=!torch;if(await apply({torch:next})&&request===settingGeneration.current.torch)setTorch(next);};
 const changeZoom=async(value:number)=>{if(!Number.isFinite(value))return;const request=++settingGeneration.current.zoom,range=caps.zoom??DIGITAL_ZOOM_RANGE,bounded=Math.max(range.min,Math.min(range.max,value));if((!caps.zoom||await apply({zoom:bounded}))&&request===settingGeneration.current.zoom)setZoom(bounded);};
 const capture=async():Promise<File>=>{
  const v=video.current,track=stream.current?.getVideoTracks()[0],id=generation.current;if(!v||!ready||!track||track.readyState!=='live')throw new Error('Wait for a usable camera frame.');
  const photo=await captureStudioPhoto(v,track,caps.zoom?1:zoom,controller.current.signal);
  if(id!==generation.current||stream.current?.getVideoTracks()[0]!==track)throw new Error('Camera changed or closed. Capture again.');
  return photo;
 };
 const frameReady=()=>{const v=video.current;if(v?.srcObject===stream.current&&stream.current?.getVideoTracks()[0]?.readyState==='live'&&v.videoWidth&&v.videoHeight){setPreviewAspect(v.videoWidth/v.videoHeight);setReady(true);}};
 return {video,ready,setReady:frameReady,error,caps,torch,zoom,starting,start,stop,capture,toggleTorch,changeZoom,previewAspect,zoomRange:caps.zoom??DIGITAL_ZOOM_RANGE,digitalZoom:caps.zoom?1:zoom};
}
