import { useCallback,useEffect,useRef,useState } from 'react';
import { decodeLocalRaster } from '../lib/localCoinPhoto';
import { prepareFrozenPreviewRaster } from '../lib/pixelhoover/frozenPreviewStudio';
import { runCoinWorker } from '../lib/pixelhoover/coinWorkerClient';
import type { ExactCutoutResult } from '../lib/pixelhoover/frozenCoinEngine';

export function useCoinWorker(){
 const active=useRef<AbortController>();
 const [isProcessing,setProcessing]=useState(false),[error,setError]=useState<string|null>(null),[lastDurationMs,setDuration]=useState<number|null>(null);
 const [lastMode,setMode]=useState<'worker'|'direct canvas'|null>(null);
 const cancel=useCallback(()=>{active.current?.abort();active.current=undefined;setProcessing(false);},[]);
 useEffect(()=>()=>{active.current?.abort();active.current=undefined;},[]);
 const processFile=useCallback(async(file:File):Promise<ExactCutoutResult>=>{
  active.current?.abort();const controller=new AbortController();active.current=controller;
  setProcessing(true);setError(null);setDuration(null);setMode(null);
  try{
   if(!file.size||file.size>20*1024*1024)throw new Error('Choose a photograph up to 20 MB.');
   const raster=await decodeLocalRaster(file,controller.signal);
   let prepared: Awaited<ReturnType<typeof runCoinWorker>>,mode:'worker'|'direct canvas'='worker';
   try{prepared=await runCoinWorker(raster,controller.signal);}
   catch(workerError){
    if(controller.signal.aborted)throw workerError;
    // The worker may have transferred its input. Decode the original again;
    // the same validated, source-pixel engine runs locally on the main thread.
    const retry=await decodeLocalRaster(file,controller.signal);
    if(controller.signal.aborted)throw new Error('Photo preparation cancelled.');
    const start=performance.now();
    prepared={requestId:'direct',result:prepareFrozenPreviewRaster(retry.data,retry.width,retry.height),durationMs:performance.now()-start};
    mode='direct canvas';
   }
   const {result,durationMs}=prepared;
   if(controller.signal.aborted)throw new Error('Photo preparation cancelled.');
   if(result.ok===false)throw new Error(result.reason);
   if(!result.geometry)throw new Error('This photo required the legacy recovery path. Retake for a frozen-fence Hoover preview.');
   if(active.current===controller){setDuration(durationMs);setMode(mode);}
   return {imageId:file.name,width:result.width,height:result.height,rgba:result.pixels,...result.geometry};
  }catch(e){
   if(active.current===controller)setError(e instanceof Error?e.message:'Coin processing failed.');
   throw e;
  }finally{if(active.current===controller){active.current=undefined;setProcessing(false);}}
 },[]);
 const processWithTiming=useCallback(async(file:File)=>{const start=performance.now(),cutout=await processFile(file);return {cutout,durationMs:performance.now()-start};},[processFile]);
 return {processFile,processWithTiming,cancel,isProcessing,error,lastDurationMs,lastMode};
}
