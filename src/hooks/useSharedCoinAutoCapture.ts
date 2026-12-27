import {useEffect,useRef,useState} from 'react';
import {advanceScanLock,emptyScanLock,faceDifference,nextAutomaticZoom,scannerDefaults,type CoinDetection} from '@/shared/intelligentScanner';
import {detectCoinFrame} from '@/services/scanner/coinDetection';
import type {useCaptureCamera} from '@/hooks/useCaptureCamera';
/** SWISH's native scan lock and detector, using a browser video frame adapter.
 * Never fires a third shutter; manual capture remains available on every device. */
export function useSharedCoinAutoCapture(camera:ReturnType<typeof useCaptureCamera>,enabled:boolean,step:string,onReady:(d:CoinDetection)=>void){
 const latest=useRef({camera,onReady});latest.current={camera,onReady};
 const zoomHandled=useRef(false),previousFace=useRef<CoinDetection|null>(null),[status,setStatus]=useState('');
 useEffect(()=>{if(step==='Obverse')previousFace.current=null;},[step]);
 useEffect(()=>{
  if(!enabled||!camera.active||!camera.ready||!camera.track||!['Obverse','Reverse'].includes(step)){setStatus('');return;}
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
  if(!ctx)return;
  let state=emptyScanLock(),fired=false;
  const timer=window.setInterval(()=>{
   const c=latest.current.camera,v=c.video.current;
   if(fired||document.hidden||!v||v.readyState<2||!v.videoWidth||!v.videoHeight||c.zoomBusy||c.focusBusy||!c.active){state=emptyScanLock();return;}
   try{
    const ratio=Math.min(1,384/Math.max(v.videoWidth,v.videoHeight));
    canvas.width=Math.round(v.videoWidth*ratio);canvas.height=Math.round(v.videoHeight*ratio);
    ctx.drawImage(v,0,0,canvas.width,canvas.height);
    const d=detectCoinFrame({data:ctx.getImageData(0,0,canvas.width,canvas.height).data,width:canvas.width,height:canvas.height,channels:4,at:Date.now()},scannerDefaults.minSharpness);
    if(d&&!zoomHandled.current&&step==='Obverse'&&c.zoomKind==='hardware'){
     // One real, capability-bounded zoom, as in SWISH native. No digital crop.
     if(c.zoom>Math.max(1,c.zoomRange.min)+.05)zoomHandled.current=true;
     else{
      const target=nextAutomaticZoom(d,{liveFrames:true,zoom:true,minZoom:c.zoomRange.min,maxZoom:c.zoomRange.max,qualityMaxZoom:c.zoomRange.max,currentZoom:c.zoom,focus:c.focusSupported,torch:!!c.capabilities.torch,fullResolution:c.stillAvailable,adapter:'browser'},scannerDefaults);
      if(target!==null){zoomHandled.current=true;state=emptyScanLock();void c.adjust({zoom:target});setStatus('Adjusting zoom');return;}
     }
    }
    // Do not automatically recapture the obverse as the reverse.
    const blocked=step==='Reverse'&&!!d&&(!previousFace.current||faceDifference(previousFace.current.fingerprint,d.fingerprint)<.07);
    state=advanceScanLock(state,d,scannerDefaults,Date.now(),false,blocked);
    setStatus(blocked?'Turn coin over (manual shutter also available)':state.instruction);
    if(state.ready&&d){fired=true;if(step==='Obverse')previousFace.current=d;latest.current.onReady(d);}
   }catch{state=emptyScanLock();setStatus('Use the manual shutter');}
  },scannerDefaults.frameIntervalMs);
  return()=>{clearInterval(timer);canvas.width=canvas.height=1;};
 },[enabled,step,camera.active,camera.ready,camera.track]);
 return status;
}
