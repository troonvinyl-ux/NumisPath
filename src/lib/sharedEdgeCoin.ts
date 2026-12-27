// Shared SWISH production route; the local frozen core is only a rollback/diagnostic.
import {archiveOriginalWithRecovery} from './archiveOriginalWithRecovery';
import {getBackend,SHARED_BACKEND_URL} from '@/lib/backend';
import {coinScope,verifyScope} from '@/lib/sharedCoins';
import {readNumisEdgeProduction,validateNumisEdgeResult} from '@swish/lib/numisEdgeContract';
import {numisEdgeProcessingCopy} from '@swish/lib/numisEdgeInput';
import {verifyNumisEdgePng} from '@swish/lib/numisEdgePng';
import {prepareLocalCoin as local,type LocalCoinMode} from '@/lib/localCoinPhoto';
import {HOOVER_STUDIO_VERSION} from '@/lib/pixelhoover/studio';
import type {LocalCoinAttempt} from '@/types/localCoinPhoto';
const digest=async(blob:Blob)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),v=>v.toString(16).padStart(2,'0')).join('');
const failed=(message:string):LocalCoinAttempt=>({status:'fallback',message,retryDirect:false});
const denied=(e:any)=>[401,402,403,429].includes(e?.context?.status);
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
  const production=readNumisEdgeProduction(status.data);
  if(!['image/jpeg','image/png'].includes(file.type)||!file.size||file.size>20*1024*1024)return failed('Shared cutout needs a JPEG or PNG photograph. Your original is safe.');
  const hash=await digest(file),path=scope.userId+'/'+scope.tenantId+'/'+hash+(file.type==='image/png'?'.png':'.jpg'),storage=sb.storage.from('swish-edge-originals');
  await archiveOriginalWithRecovery({signal:controller.signal,upload:()=>storage.upload(path,file,{contentType:file.type,upsert:false}),download:()=>storage.download(path),verify:async blob=>await digest(blob)===hash});
  const imageDataUrl=await numisEdgeProcessingCopy(file,controller.signal);controller.signal.throwIfAborted();await verifyScope(scope);
  const options={body:{imageDataUrl,originalPath:path,tenantId:scope.tenantId,nicheId:'coins'},signal:controller.signal};
  const result=await sb.functions.invoke('swish-edge-remove-background',options);controller.signal.throwIfAborted();
  if(result.error)return failed(denied(result.error)?'SWISH photo access or allowance unavailable. Your original is safe.':'Background removal needs adjustment. Your original is safe.');
  const proof=validateNumisEdgeResult(result.data,SHARED_BACKEND_URL,scope,production,hash,path);
  const x=result.data;await verifyScope(scope);await verifyNumisEdgePng(String(proof.transparentUri),controller.signal);
  const remote=new URL(x.transparentUri),root=new URL(SHARED_BACKEND_URL),expected='/storage/v1/object/public/item-images/'+scope.tenantId+'/studio/'+scope.userId+'/coins/edge/'+x.cacheKey+'/transparent.png';
  if(remote.origin!==root.origin||remote.pathname!==expected||remote.search||remote.hash||remote.username||remote.password)throw new Error('Unverified cutout location');
  const png=await fetch(remote.href,{signal:controller.signal});if(!png.ok)throw new Error('Cutout unavailable');
  const blob=await png.blob(),header=new Uint8Array(await blob.slice(0,24).arrayBuffer());if(blob.type!=='image/png'||header.length!==24||![137,80,78,71,13,10,26,10].every((v,i)=>header[i]===v))throw new Error('Invalid transparent PNG');
  const view=new DataView(header.buffer),width=view.getUint32(16),height=view.getUint32(20);if(width!==height||width<32||width>1600)throw new Error('Invalid cutout dimensions');
  controller.signal.throwIfAborted();
  return {status:'ready',url:URL.createObjectURL(blob),blob,width,height,version:HOOVER_STUDIO_VERSION,warnings:Array.isArray(x.warnings)?x.warnings.filter((v:unknown):v is string=>typeof v==='string'):[],edge:{engineVersion:x.engineVersion,engineBuildHash:x.engineBuildHash,sourceHash:hash,runId:String(x.runId??''),inputMode:x.inputMode,processingInputHash:x.processingInputHash,proof}};
 }catch(error){if(controller.signal.aborted||signal.aborted)return failed('Photo preparation cancelled or timed out. Your original is safe.');return failed(error instanceof Error?error.message+' Your original is safe.':'Background removal unavailable. Your original is safe.');}
 finally{clearTimeout(timer);signal.removeEventListener('abort',cancel);}
}
