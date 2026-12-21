// Shared SWISH production route; the local frozen core is only a rollback/diagnostic.
import {getBackend,SHARED_BACKEND_URL} from '@/lib/backend';
import {coinScope,verifyScope} from '@/lib/sharedCoins';
import {prepareLocalCoin as local,decodeLocalRaster,type LocalCoinMode} from '@/lib/localCoinPhoto';
import {HOOVER_STUDIO_VERSION} from '@/lib/pixelhoover/studio';
import type {LocalCoinAttempt} from '@/types/localCoinPhoto';
const hex=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const digest=async(blob:Blob)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),v=>v.toString(16).padStart(2,'0')).join('');
const failed=(message:string):LocalCoinAttempt=>({status:'fallback',message,retryDirect:false});
const denied=(e:any)=>[401,402,403,429].includes(e?.context?.status);
async function processingCopy(file:Blob,signal:AbortSignal){
 const raster=await decodeLocalRaster(file,signal),src=document.createElement('canvas'),dst=document.createElement('canvas');
 try{src.width=raster.width;src.height=raster.height;const s=src.getContext('2d');if(!s)throw new Error('Photo canvas unavailable');s.putImageData(raster,0,0);
 const scale=Math.min(1,1600/Math.max(raster.width,raster.height));dst.width=Math.round(raster.width*scale);dst.height=Math.round(raster.height*scale);
 const d=dst.getContext('2d');if(!d)throw new Error('Photo canvas unavailable');d.fillStyle='white';d.fillRect(0,0,dst.width,dst.height);d.drawImage(src,0,0,dst.width,dst.height);
 const copy=dst.toDataURL('image/jpeg',.9);signal.throwIfAborted();if(copy.length>3_000_000)throw new Error('Processing copy too large');return copy;
 }finally{src.width=src.height=dst.width=dst.height=1;}
}
export async function prepareSharedCoin(file:Blob,signal:AbortSignal,mode:LocalCoinMode='auto'):Promise<LocalCoinAttempt>{
 if(mode!=='auto')return local(file,signal,mode);
 const controller=new AbortController(),cancel=()=>controller.abort(),timer=setTimeout(cancel,70000);
 signal.addEventListener('abort',cancel,{once:true});if(signal.aborted)cancel();
 try{
  const sb=getBackend(),scope=await coinScope();await verifyScope(scope);controller.signal.throwIfAborted();
  const statusOptions={body:{route:'status'},signal:controller.signal};
  const status=await sb.functions.invoke('swish-edge-remove-background',statusOptions);controller.signal.throwIfAborted();
  if(status.error)return failed(denied(status.error)?'SWISH photo access unavailable. Your original is safe.':'Shared SWISH engine unavailable. Your original is retained; retry when available.');
  if(!status.data?.enabled||!status.data?.built)return failed('Shared SWISH engine is not active. Your original is retained.');
  if(status.data.sourceRevision!=='aec502d36ba3acda07e5cc2975c4291d2ee86f20'||!hex(status.data.buildHashes?.[status.data.versionId]))return failed('Shared engine revision needs verification. Your original is safe.');
  if(!['image/jpeg','image/png'].includes(file.type)||!file.size||file.size>20*1024*1024)return failed('Shared cutout needs a JPEG or PNG photograph. Your original is safe.');
  const hash=await digest(file),path=scope.userId+'/'+scope.tenantId+'/'+hash+(file.type==='image/png'?'.png':'.jpg'),storage=sb.storage.from('swish-edge-originals');
  const up=await storage.upload(path,file,{contentType:file.type,upsert:false});if(up.error&&!/already exists|duplicate/i.test(up.error.message))throw new Error('Original archive upload failed');
  const back=await storage.download(path);if(back.error||!back.data||await digest(back.data)!==hash)throw new Error('Original archive byte verification failed');
  const imageDataUrl=await processingCopy(file,controller.signal);controller.signal.throwIfAborted();await verifyScope(scope);
  const options={body:{imageDataUrl,originalPath:path,tenantId:scope.tenantId,nicheId:'coins'},signal:controller.signal};
  const result=await sb.functions.invoke('swish-edge-remove-background',options);controller.signal.throwIfAborted();
  if(result.error)return failed(denied(result.error)?'SWISH photo access or allowance unavailable. Your original is safe.':'Background removal needs adjustment. Your original is safe.');
  const x=result.data,checks=x?.quality?.checks;
  if(x?.status!=='ready'||x.quality?.method!=='pixelhoover'||x.quality?.sourcePixelsOnly!==true||x.sourceHash!==hash||x.engineVersion!==status.data.versionId||x.engineBuildHash!==status.data.buildHashes?.[x.engineVersion]||!hex(x.processingInputHash)||!['archived-original','bounded-copy'].includes(x.inputMode)||(x.inputMode==='archived-original'&&x.processingInputHash!==hash)||!hex(x.cacheKey)||!['sourceUnchanged','foregroundPresent','transparencyPresent','closeCrop'].every(k=>checks?.[k]===true))return failed('Background removal needs adjustment. Your original is safe.');
  const remote=new URL(x.transparentUri),root=new URL(SHARED_BACKEND_URL),expected='/storage/v1/object/public/item-images/'+scope.tenantId+'/studio/'+scope.userId+'/coins/edge/'+x.cacheKey+'/transparent.png';
  if(remote.origin!==root.origin||remote.pathname!==expected||remote.search||remote.hash||remote.username||remote.password)throw new Error('Unverified cutout location');
  const png=await fetch(remote.href,{signal:controller.signal});if(!png.ok)throw new Error('Cutout unavailable');
  const blob=await png.blob(),header=new Uint8Array(await blob.slice(0,24).arrayBuffer());if(blob.type!=='image/png'||header.length!==24||![137,80,78,71,13,10,26,10].every((v,i)=>header[i]===v))throw new Error('Invalid transparent PNG');
  const view=new DataView(header.buffer),width=view.getUint32(16),height=view.getUint32(20);if(width!==height||width<32||width>1600)throw new Error('Invalid cutout dimensions');
  controller.signal.throwIfAborted();
  return {status:'ready',url:URL.createObjectURL(blob),blob,width,height,version:HOOVER_STUDIO_VERSION,warnings:Array.isArray(x.warnings)?x.warnings.filter((v:unknown):v is string=>typeof v==='string'):[],edge:{engineVersion:x.engineVersion,engineBuildHash:x.engineBuildHash,sourceHash:hash,runId:String(x.runId??''),inputMode:x.inputMode,processingInputHash:x.processingInputHash}};
 }catch(error){if(controller.signal.aborted||signal.aborted)return failed('Photo preparation cancelled or timed out. Your original is safe.');return failed(error instanceof Error?error.message+' Your original is safe.':'Background removal unavailable. Your original is safe.');}
 finally{clearTimeout(timer);signal.removeEventListener('abort',cancel);}
}
