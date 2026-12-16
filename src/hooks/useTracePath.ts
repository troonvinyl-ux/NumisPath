import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { LabSource } from '@/types/numisedgeLab';
import type { TraceOptions, TracePoint, TraceState } from '@/pages/studio/fence-engine';
import type { TighteningOptions, TracePathOutput, TraceProgress, TraceWorkerMessage } from '@/lib/tracepath/types';
export default function useTracePath(source:LabSource|undefined){
 const [output,setOutput]=useState<TracePathOutput>(),[progress,setProgress]=useState<TraceProgress>(),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const active=useRef<Worker>(),timer=useRef<ReturnType<typeof setTimeout>>();
 const cancel=useCallback(()=>{active.current?.terminate();active.current=undefined;if(timer.current)clearTimeout(timer.current);setBusy(false);setProgress(undefined);},[]);
 useEffect(()=>{cancel();setOutput(undefined);setError('');return cancel;},[source,cancel]);
 const run=useCallback((mode:'manual'|'automatic'|'refine',guide:TracePoint[],traceOptions:TraceOptions,options:TighteningOptions,initial?:TraceState,initialTimeMs=0,truth?:Uint8Array)=>{
  if(!source)return;cancel();setError('');setOutput(undefined);setBusy(true);setProgress({stage:'Starting local worker'});
  if(typeof Worker==='undefined'){const message='This browser cannot run local processing workers. Use a current supported browser.';setError(message);setBusy(false);toast.error(message);return;}
  const worker=new Worker(new URL('../lib/tracepath.worker.ts',import.meta.url),{type:'module'});active.current=worker;const finish=()=>{if(timer.current)clearTimeout(timer.current);worker.terminate();if(active.current===worker)active.current=undefined;setBusy(false);};
  worker.onmessage=(event:MessageEvent<TraceWorkerMessage>)=>{if(active.current!==worker)return;const message=event.data;if(message.kind==='progress')setProgress(message.progress);else if(message.kind==='error'){setError(message.message);toast.error(message.message);finish();}else{setOutput(message.output);setProgress({stage:message.output.result.validation.approved?'Validated perimeter and finished PNGs ready':'Perimeter not approved — inspect the affected sections'});if(!message.output.result.validation.approved)toast.info('Trace retained for inspection; no mask was generated.');else toast.success('Validated perimeter rendered from the original photograph.');finish();}};
  worker.onerror=event=>{if(active.current!==worker)return;const message=event.message||'TracePath worker failed. Retry or use a smaller photograph.';setError(message);toast.error(message);finish();};
  timer.current=setTimeout(()=>{if(active.current===worker){setError('Local processing exceeded 60 seconds. Reduce the photograph size or tracing search band.');toast.error('TracePath timed out.');finish();}},60000);
  // Structured cloning preserves both the original raster and the manual tracer.
  worker.postMessage({processing:source.processing,original:source.image,mode,guide,traceOptions,options,initial,initialTimeMs,truth:truth??(source.truthVerified?source.truth:undefined),sourceName:source.name,decodingMs:source.decodingMs});
 },[source,cancel]);
 return {output,progress,busy,error,run,cancel};
}
