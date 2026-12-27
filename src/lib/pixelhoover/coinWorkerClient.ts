import type { CoinWorkerRequest, CoinWorkerResponse } from '@/workers/coinWorker';
/** Transfers ownership of the image data. On failure, re-decode the original Blob;
 * do not retain a second full-resolution RGBA allocation on the happy path. */
export function runCoinWorker(raster:ImageData,signal:AbortSignal):Promise<CoinWorkerResponse>{
 return new Promise((resolve,reject)=>{
  let worker:Worker|undefined,done=false,timer:ReturnType<typeof setTimeout>|undefined;
  const finish=(value?:CoinWorkerResponse,error?:Error)=>{
   if(done)return;done=true;clearTimeout(timer);signal.removeEventListener('abort',abort);
   if(worker){worker.onmessage=null;worker.onerror=null;worker.onmessageerror=null;worker.terminate();}
   if(error)reject(error);else resolve(value!);
  };
  const abort=()=>finish(undefined,new DOMException('Photo preparation cancelled.','AbortError'));
  signal.addEventListener('abort',abort,{once:true});
  try{
   if(signal.aborted){abort();return;}
   // One worker per request: no shared mutable job state, stale message or cross-face races.
   const requestId=crypto.randomUUID();
   worker=new Worker(new URL('../../workers/coinWorker.ts',import.meta.url),{type:'module'});
   worker.onmessage=({data}:MessageEvent<CoinWorkerResponse>)=>{
    if(!data||typeof data!=='object'){finish(undefined,new Error('Invalid worker output.'));return;}
    if(data.requestId!==requestId)return;
    if(!data.result||typeof data.result.ok!=='boolean'||!Number.isFinite(data.durationMs)||data.durationMs<0){finish(undefined,new Error('Invalid worker output.'));return;}
    const result=data.result;
    if(result.ok){
     const valid=Number.isInteger(result.width)&&Number.isInteger(result.height)&&result.width>=32&&result.width<=512&&result.width===result.height&&result.pixels instanceof Uint8ClampedArray&&result.pixels.length===result.width*result.height*4&&result.geometry&&Array.isArray(result.geometry.croppedPolygon)&&result.geometry.croppedPolygon.length>=3&&result.geometry.croppedPolygon.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))&&Number.isFinite(result.geometry.croppedCentroid?.x)&&Number.isFinite(result.geometry.croppedCentroid?.y);
     if(!valid){finish(undefined,new Error('Invalid protected coin output.'));return;}
    }else if(result.ok===false&&typeof result.reason!=='string'){finish(undefined,new Error('Invalid worker output.'));return;}
    finish(data);
   };
   worker.onerror=()=>finish(undefined,new Error('Worker could not start.'));
   worker.onmessageerror=()=>finish(undefined,new Error('Worker output unreadable.'));
   timer=setTimeout(()=>finish(undefined,new Error('Worker timed out.')),25000);
   const message:CoinWorkerRequest={requestId,pixels:raster.data,width:raster.width,height:raster.height};
   worker.postMessage(message,[raster.data.buffer as ArrayBuffer]);
  }catch(error){finish(undefined,error instanceof Error?error:new Error('Worker unavailable.'));}
 });
}
