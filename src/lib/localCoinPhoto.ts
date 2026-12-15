import type { MaskResult } from './localCoinMask.mjs';
export type LocalCoinAttempt={status:'ready';url:string;blob:Blob}|{status:'fallback';message:string};
function masked(pixels:ImageData,signal:AbortSignal):Promise<MaskResult>{
 return new Promise((resolve,reject)=>{
  const worker=new Worker(new URL('./localCoinWorker.ts',import.meta.url),{type:'module'});
  const finish=()=>{clearTimeout(timer);signal.removeEventListener('abort',cancel);worker.terminate();};
  const cancel=()=>{finish();reject(new Error('Photo preparation cancelled or timed out.'));};
  const timer=setTimeout(cancel,10000);signal.addEventListener('abort',cancel,{once:true});
  if(signal.aborted){cancel();return;}
  worker.onmessage=e=>{finish();resolve(e.data as MaskResult);};worker.onerror=()=>{finish();reject(new Error('Local image worker unavailable.'));};
  try{worker.postMessage({pixels:pixels.data,width:pixels.width,height:pixels.height},[pixels.data.buffer as ArrayBuffer]);}catch(e){finish();reject(e);}
 });
}
/** Original stays untouched. Working raster may be downsampled; only the local copy is cropped. */
export async function prepareLocalCoin(file:Blob,signal:AbortSignal):Promise<LocalCoinAttempt>{
 try{
  if(signal.aborted)throw new Error('Photo preparation cancelled.');
  const bitmap=await createImageBitmap(file);let pixels:ImageData;
  try{const scale=Math.min(1,1200/Math.max(bitmap.width,bitmap.height));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(bitmap.width*scale));c.height=Math.max(1,Math.round(bitmap.height*scale));const ctx=c.getContext('2d',{willReadFrequently:true});if(!ctx)throw new Error('Image canvas unavailable.');ctx.drawImage(bitmap,0,0,c.width,c.height);pixels=ctx.getImageData(0,0,c.width,c.height);}finally{bitmap.close();}
  const result=await masked(pixels,signal);
  if(result.ok===false)return {status:'fallback',message:result.reason};
  if(signal.aborted)throw new Error('Photo preparation cancelled.');
  const c=document.createElement('canvas');c.width=result.width;c.height=result.height;const ctx=c.getContext('2d');if(!ctx)throw new Error('PNG export unavailable.');
  const image=ctx.createImageData(result.width,result.height);image.data.set(result.pixels);ctx.putImageData(image,0,0);
  const blob=await new Promise<Blob>((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(new Error('PNG export failed.')),'image/png'));
  if(signal.aborted)throw new Error('Photo preparation cancelled.');
  return {status:'ready',url:URL.createObjectURL(blob),blob};
 }catch(e){return {status:'fallback',message:e instanceof Error?e.message:'Local photo preparation unavailable.'};}
}
