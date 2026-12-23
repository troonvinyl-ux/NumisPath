import { prepareHooverRaster, HOOVER_STUDIO_VERSION } from '@/lib/pixelhoover/studio';
import type { CoinMaskResult, LocalCoinAttempt } from '@/types/localCoinPhoto';
export type { LocalCoinAttempt } from '@/types/localCoinPhoto';
export const PHOTO_PIPELINE_VERSION = HOOVER_STUDIO_VERSION + ' / studio-auto';
export type LocalCoinMode='auto'|'direct'|'worker';
const MAX_PIXELS=13_000_000;
const readyCache=new WeakMap<Blob,Omit<Extract<LocalCoinAttempt,{status:'ready'}>,'url'>>();
const cancelled=()=>new Error('Photo preparation cancelled.');
/** Decode in a normal DOM canvas: works even without worker OffscreenCanvas or createImageBitmap. */
export async function decodeLocalRaster(file:Blob,signal:AbortSignal):Promise<ImageData>{
 if(signal.aborted)throw cancelled();
 const url=URL.createObjectURL(file);
 try{
  const image=await new Promise<HTMLImageElement>((resolve,reject)=>{
   const img=new Image();
   const finish=()=>{clearTimeout(timer);signal.removeEventListener('abort',abort);img.onload=null;img.onerror=null;};
   const abort=()=>{finish();img.src='';reject(cancelled());};
   const timer=setTimeout(()=>{finish();img.src='';reject(new Error('Photograph decoding timed out.'));},15000);
   img.onload=()=>{finish();resolve(img);};img.onerror=()=>{finish();reject(new Error('Browser could not decode this photograph.'));};
   signal.addEventListener('abort',abort,{once:true});if(signal.aborted){abort();return;}img.src=url;
  });
  if(signal.aborted)throw cancelled();
  const w=image.naturalWidth,h=image.naturalHeight;
  if(w<64||h<64)throw new Error('Photograph too small (minimum 64 pixels per side).');
  if(w*h>MAX_PIXELS)throw new Error('Choose an original photograph up to 13 megapixels.');
  const canvas=document.createElement('canvas');
  try{canvas.width=w;canvas.height=h;
   const context=canvas.getContext('2d',{willReadFrequently:true});
   if(!context)throw new Error('Browser image canvas unavailable.');
   context.drawImage(image,0,0,canvas.width,canvas.height);
   return context.getImageData(0,0,canvas.width,canvas.height);
  }finally{canvas.width=1;canvas.height=1;}
 }finally{URL.revokeObjectURL(url);}
}
function workerMask(raster:ImageData,signal:AbortSignal):Promise<CoinMaskResult>{
 return new Promise((resolve,reject)=>{
  let worker:Worker|undefined,done=false,timer:ReturnType<typeof setTimeout>|undefined;
  const finish=(result?:CoinMaskResult,error?:Error)=>{if(done)return;done=true;clearTimeout(timer);signal.removeEventListener('abort',abort);worker?.terminate();if(error)reject(error);else resolve(result!);};
  const abort=()=>finish(undefined,cancelled());
  signal.addEventListener('abort',abort,{once:true});
  try{
   if(signal.aborted){abort();return;}
   worker=new Worker(new URL('./localCoinPhoto.worker.ts',import.meta.url),{type:'module'});
   worker.onmessage=({data}:MessageEvent<CoinMaskResult>)=>finish(data);
   worker.onerror=()=>finish(undefined,new Error('Worker could not start.'));
   worker.onmessageerror=()=>finish(undefined,new Error('Worker output unreadable.'));
   timer=setTimeout(()=>finish(undefined,new Error('Worker timed out.')),25000);
   // Send a copy; keep the raster available for the no-worker fallback.
   const pixels=raster.data.slice();worker.postMessage({pixels,width:raster.width,height:raster.height},[pixels.buffer]);
  }catch{finish(undefined,new Error('Worker unavailable.'));}
 });
}
function png(result:Extract<CoinMaskResult,{ok:true}>,signal:AbortSignal):Promise<Blob>{
 return new Promise((resolve,reject)=>{
  if(signal.aborted){reject(cancelled());return;}
  const canvas=document.createElement('canvas');canvas.width=result.width;canvas.height=result.height;
  const context=canvas.getContext('2d');if(!context){canvas.width=1;canvas.height=1;reject(new Error('PNG canvas unavailable.'));return;}
  const image=context.createImageData(result.width,result.height);image.data.set(result.pixels);context.putImageData(image,0,0);
  let done=false;const finish=(blob?:Blob,error?:Error)=>{if(done)return;done=true;clearTimeout(timer);signal.removeEventListener('abort',abort);canvas.width=1;canvas.height=1;if(error)reject(error);else if(blob?.size)resolve(blob);else reject(new Error('PNG export failed. Retry Improve photo.'));};
  const abort=()=>finish(undefined,cancelled()),timer=setTimeout(()=>finish(undefined,new Error('PNG export timed out. Retry Improve photo.')),15000);
  signal.addEventListener('abort',abort,{once:true});if(signal.aborted){abort();return;}
  try{canvas.toBlob(blob=>finish(blob??undefined),'image/png');}catch(error){finish(undefined,error instanceof Error?error:new Error('PNG export failed.'));}
 });
}
export async function prepareLocalCoin(file:Blob,signal:AbortSignal,mode:LocalCoinMode='auto'):Promise<LocalCoinAttempt>{
 let stage='Input',dimensions='',method=mode==='direct'?'direct canvas':'worker';
 const fallback=(reason:string):LocalCoinAttempt=>({status:'fallback',message:stage+(dimensions?' '+dimensions:'')+': '+reason+' Original retained.'});
 try{
  if(signal.aborted)throw cancelled();
  const cached=mode==='auto'?readyCache.get(file):undefined;if(cached)return {...cached,url:URL.createObjectURL(cached.blob)};
  if(!file.size||file.size>20*1024*1024)return fallback('Choose a photograph up to 20 MB.');
  if(file.type&&!['image/jpeg','image/png','image/webp','image/heic','image/heif','application/octet-stream'].includes(file.type))return fallback('Unsupported photo format: '+file.type);
  stage='Decode';const raster=await decodeLocalRaster(file,signal);dimensions=raster.width+'×'+raster.height;
  stage='Outline';
  let result:CoinMaskResult;
  const direct=async():Promise<CoinMaskResult>=>{
   // Deliberately no Worker, transfer, message protocol or external provider. Use the
   // original decoded raster exactly as returned by the DOM canvas.
   await new Promise<void>(resolve=>setTimeout(resolve,0));if(signal.aborted)throw cancelled();
   try{return prepareHooverRaster(raster.data,raster.width,raster.height);}
   catch(error){throw new Error('Direct outline algorithm threw: '+(error instanceof Error?error.message:String(error)));}
  };
  if(mode==='direct'){
   result=await direct();
  }else{
   try{result=await workerMask(raster,signal);}
   catch(error){
    if(signal.aborted)throw cancelled();
    // Worker-only is a diagnostic. Never silently route it through the direct path.
    if(mode==='worker')throw new Error('Worker-only execution failed: '+(error instanceof Error?error.message:String(error)));
    method='canvas fallback';result=await direct();
   }
  }
  if(signal.aborted)throw cancelled();
  if(result.ok===false)return fallback(result.reason+' ('+method+')');
  stage='PNG';const blob=await png(result,signal);if(signal.aborted)throw cancelled();
  const ready={status:'ready' as const,blob,width:result.width,height:result.height,version:result.version??HOOVER_STUDIO_VERSION,warnings:result.warnings??[]};if(mode==='auto')readyCache.set(file,ready);return {...ready,url:URL.createObjectURL(blob)};
 }catch(e){return fallback((e instanceof Error?e.message:'Local preparation failed.')+' ('+method+')');}
}
