import type { CoinWorkerRequest, CoinWorkerResponse } from '../../workers/coinWorker';
/** Transfers ownership of the image data. On failure, re-decode the original Blob;
 * do not retain a second full-resolution RGBA allocation on the happy path. */
export function runCoinWorker(raster:ImageData,signal:AbortSignal):Promise<CoinWorkerResponse>{
 return new Promise((resolve,reject)=>{
  let worker:Worker|undefined,done=false,timer:ReturnType<typeof setTimeout>|undefined;
  const finish=(value?:CoinWorkerResponse,error?:Error)=>{
   if(done)return;done=true;clearTimeout(timer);signal.removeEventListener('abort',abort);worker?.terminate();
   if(error)reject(error);else resolve(value!);
  };
  const abort=()=>finish(undefined,new Error('Photo preparation cancelled.'));
  signal.addEventListener('abort',abort,{once:true});
  try{
   if(signal.aborted){abort();return;}
   // One worker per request: no shared mutable job state, stale message or cross-face races.
   const requestId=crypto.randomUUID();
   worker=new Worker(new URL('../../lib/localCoinPhoto.worker.ts',import.meta.url),{type:'module'});
   worker.onmessage=({data}:MessageEvent<CoinWorkerResponse>)=>{
    if(!data||typeof data!=='object'){finish(undefined,new Error('Invalid worker output.'));return;}
    if(data.requestId!==requestId)return;
    if(!data.result||typeof data.durationMs!=='number'){finish(undefined,new Error('Invalid worker output.'));return;}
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
