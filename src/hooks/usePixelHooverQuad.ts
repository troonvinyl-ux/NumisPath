import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { hooverArtifacts, saveHooverBlob } from '@/lib/pixelhoover/browser';
import type { HooverMessage, HooverOptions, HooverResult, HooverSnapshot, HooverSource } from '@/lib/pixelhoover/types';
export type HooverRunState='idle'|'running'|'pausing'|'paused'|'encoding'|'complete'|'error';
export default function usePixelHooverQuad(source:HooverSource|undefined){
 const [snapshot,setSnapshot]=useState<HooverSnapshot>(),[result,setResult]=useState<HooverResult>(),[state,setState]=useState<HooverRunState>('idle'),[error,setError]=useState('');
 const active=useRef<Worker>(),generation=useRef(0),urls=useRef<string[]>([]),pace=useRef({speed:4,animated:true});
 const clear=useCallback(()=>{generation.current++;active.current?.terminate();active.current=undefined;for(const url of urls.current)URL.revokeObjectURL(url);urls.current=[];setSnapshot(undefined);setResult(undefined);setError('');setState('idle');},[]);
 useEffect(()=>{clear();return()=>{generation.current++;active.current?.terminate();for(const url of urls.current)URL.revokeObjectURL(url);urls.current=[];};},[source,clear]);
 const run=useCallback((options:HooverOptions,autoExport:boolean)=>{
  if(!source)return;clear();setState('running');const version=generation.current;
  if(typeof Worker==='undefined'){const message='Local workers are unavailable. Use a current browser.';setError(message);setState('error');toast.error(message);return;}
  console.log('[Pixel Hoover Quad] Start local run',source.name,source.raster.width,source.raster.height,options,pace.current);
  const worker=new Worker(new URL('../lib/pixelhoover.worker.ts',import.meta.url),{type:'module'});active.current=worker;
  const fail=(message:string)=>{if(generation.current!==version)return;worker.terminate();active.current=undefined;setState('error');setError(message);toast.error(message);};
  worker.onerror=event=>fail(event.message||'Pixel Hoover worker failed. Restart with a smaller photograph.');
  worker.onmessage=(event:MessageEvent<HooverMessage>)=>{
   if(generation.current!==version)return;const message=event.data;
   if(message.kind==='progress')setSnapshot(message.snapshot);
   else if(message.kind==='paused'){setSnapshot(previous=>previous?{...previous,stats:message.stats}:previous);setState('paused');}
   else if(message.kind==='error')fail(message.message);
   else if(message.kind==='done'){
    worker.terminate();active.current=undefined;console.log('[Pixel Hoover Quad] Coverage result',message.stats);
    if(message.stats.status!=='complete'){setState('complete');setResult({stats:message.stats,artifacts:[],encodingMs:0});toast.info(message.stats.status==='no-background'?'No exterior background matched the HSV thresholds. No cutout generated.':'No foreground remains. Review the HSV thresholds. No cutout generated.');return;}
    setState('encoding');const start=performance.now();
    void hooverArtifacts(source.raster,message.mask).then(artifacts=>{
     if(generation.current!==version){for(const artifact of artifacts)URL.revokeObjectURL(artifact.url);return;}
     urls.current=artifacts.map(artifact=>artifact.url);setResult({stats:message.stats,artifacts,encodingMs:performance.now()-start});setState('complete');
     if(autoExport)saveHooverBlob(artifacts[0].blob,'pixel-hoover-quad-transparent.png');toast.success(message.stats.detection?'Irregular contour isolated and separate sweep complete. Inspect the rim against the original.':'Exterior cleaning complete. Inspect the original against the isolated coin.');
    }).catch((e:unknown)=>fail(e instanceof Error?e.message:'PNG export failed. Use a smaller photograph.'));
   }
  };
  worker.postMessage({kind:'start',image:source.raster,options,speed:pace.current.speed,animated:pace.current.animated});
 },[source,clear]);
 const pause=useCallback(()=>{if(active.current){setState('pausing');active.current.postMessage({kind:'pause'});}},[]);
 const resume=useCallback(()=>{if(active.current){setState('running');active.current.postMessage({kind:'resume'});}},[]);
 const setPace=useCallback((speed:number,animated:boolean)=>{pace.current={speed,animated};active.current?.postMessage({kind:'pace',speed,animated});},[]);
 return {snapshot,result,state,error,run,pause,resume,setPace,clear};
}
