import {usableNumisEdge} from '@swish/lib/numisEdgeContract';
import {serializePhotoSave} from '@/lib/photoSaveQueue';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { LocalCoinAttempt } from '@/types/localCoinPhoto';
const obj=(value:unknown):Record<string,unknown>=>value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
const digest=async(value:ArrayBuffer)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',value)),b=>b.toString(16).padStart(2,'0')).join('');
export type HooverLinkSlot={originalUri:string;original:Blob;photo:Extract<LocalCoinAttempt,{status:'ready'}>};
function transparentPresentation(original:string,value:unknown):string|undefined {
 const x=obj(value);if(x.status!=='ready'||x.originalUri!==original||x.method!=='pixel-hoover'||x.background!=='transparent'||!/^pixel-hoover-quad-\d+\.\d+\.\d+$/.test(String(x.version))||typeof x.enhancedUri!=='string'||!/^[a-f0-9]{64}$/.test(String(x.sourceHash)))return;
 try{
  const src=new URL(original),dst=new URL(x.enhancedUri),base=decodeURIComponent(src.pathname).slice(0,decodeURIComponent(src.pathname).lastIndexOf('/')+1);
  if(src.protocol==='https:'&&dst.origin===src.origin&&!dst.search&&!dst.hash&&base.includes('/storage/v1/object/public/item-images/')&&decodeURIComponent(dst.pathname).startsWith(base)&&/\/(?:obverse_|reverse_)?hoover_[a-f0-9]{20}_pixel-hoover-quad-\d+\.\d+\.\d+\.png$/.test(dst.pathname))return x.enhancedUri;
 }catch{return;}
}
/** In-app display uses transparent PNG. White is an explicit marketplace/export choice,
 * available only alongside its verified same-source transparent PNG. */
export function localHooverPresentation(original:string,value:unknown,canvas:'transparent'|'white'='transparent'):string|undefined {
 const transparent=transparentPresentation(original,value);if(!transparent)return;
 const x=obj(value);
 if(canvas==='white'&&x.whiteCanvasVersion==='white-square-v1'&&typeof x.whiteUri==='string'){
  try{const src=new URL(transparent),dst=new URL(x.whiteUri);
   if(src.origin===dst.origin&&dst.pathname===src.pathname.replace(/\.png$/,'_white.png')&&!dst.search&&!dst.hash&&!dst.username&&!dst.password)return dst.href;
  }catch{/* fall back to the verified transparent presentation */}
 }
 return transparent;
}
/** Composite the isolated alpha into pure white without resampling/recolouring opaque coin pixels. */
async function whiteCanvasPng(photo:Extract<LocalCoinAttempt,{status:'ready'}>):Promise<Blob>{
 const bitmap=await createImageBitmap(photo.blob);
 const canvas=document.createElement('canvas');
 try{
  if(bitmap.width!==photo.width||bitmap.height!==photo.height||bitmap.width!==bitmap.height)throw new Error('Prepared coin canvas dimensions changed.');
  canvas.width=bitmap.width;canvas.height=bitmap.height;
  const ctx=canvas.getContext('2d');if(!ctx)throw new Error('White canvas unavailable.');
  ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0);
  return await new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('White canvas PNG export failed.')),'image/png'));
 }finally{bitmap.close();canvas.width=1;canvas.height=1;}
}
/** Small transparent PNG for browsing; the detailed processed PNG remains unchanged. */
async function thumbnailPng(photo:Extract<LocalCoinAttempt,{status:'ready'}>):Promise<Blob>{
 const bitmap=await createImageBitmap(photo.blob),canvas=document.createElement('canvas');
 try{const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Thumbnail canvas unavailable.');
  for(const maxSide of [256,192,128]){
   const scale=Math.min(1,maxSide/Math.max(bitmap.width,bitmap.height));canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
   ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
   const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(new Error('Thumbnail PNG encoding failed.')),'image/png'));
   if(blob.size<=100*1024||maxSide===128)return blob;
  }
  throw new Error('Thumbnail PNG unavailable.');
 }finally{bitmap.close();canvas.width=1;canvas.height=1;}
}
/** Only verified original-linked metadata; existing media stays untouched. */
export async function persistLocalHoover(client:SupabaseClient,tenantId:string,itemId:string,slots:readonly HooverLinkSlot[],verify:()=>Promise<void>,immutableCollectorOriginals=false):Promise<Record<string,unknown>> {
 return serializePhotoSave(tenantId+':'+itemId,async()=>{
 if(!slots.length)throw new Error('No local cutout to save.');
 const read=()=>client.from('items').select('*').eq('id',itemId).eq('tenant_id',tenantId).maybeSingle();
 await verify();const initial=await read();if(initial.error||!initial.data?.updated_at||!Array.isArray(initial.data.media))throw new Error('Original item pictures could not be verified.');
 const media=[...initial.data.media],attrs=obj(initial.data.attributes),entries={...obj(attrs._numispath_pixel_hoover)},expected:Record<string,Record<string,unknown>>={},smart={...obj(attrs._smart_studio_images)},sharedExpected:Record<string,Record<string,unknown>>={};
 for(const {originalUri,original,photo} of slots){
  if(!media.includes(originalUri)||photo.blob.type!=='image/png'||!/^pixel-hoover-quad-\d+\.\d+\.\d+$/.test(photo.version))throw new Error('Original photo or local cutout association changed.');
  const source=new URL(originalUri),prefix='/storage/v1/object/public/item-images/'+itemId+'/';
  if(source.protocol!=='https:'||!decodeURIComponent(source.pathname).startsWith(prefix)||source.search||source.hash)throw new Error('Original is not in the existing item-scoped image bucket.');
  const hash=await digest(await original.arrayBuffer()),key=await digest(new TextEncoder().encode(originalUri).buffer);
  if(photo.edge&&(photo.edge.sourceHash!==hash||! /^[a-f0-9]{64}$/.test(photo.edge.engineBuildHash)))throw new Error('Shared cutout original association changed.');
  if(photo.edge){
   const proof=photo.edge.proof;
   if(!proof||!usableNumisEdge(proof)||proof.sourceHash!==hash||proof.engineBuildHash!==photo.edge.engineBuildHash||proof.runId!==photo.edge.runId)throw new Error('Verified shared NumisEdge evidence required; original kept.');
   const savedBytes=await fetch(originalUri);if(!savedBytes.ok||await digest(await savedBytes.arrayBuffer())!==hash)throw new Error('Saved original changed; retry processing on the saved photograph.');
   const slot='existing_'+key,metadata={...proof,originalUri};
   for(const oldKey of Object.keys(smart))if(obj(smart[oldKey]).originalUri===originalUri&&obj(obj(smart[oldKey]).quality).method!=='manual-outline')delete smart[oldKey];
   smart[slot]=metadata;sharedExpected[slot]=metadata;
   for(const oldKey of Object.keys(entries))if(obj(entries[oldKey]).originalUri===originalUri)delete entries[oldKey];
   continue;
  }

  const derivativeHash=photo.edge?await digest(new TextEncoder().encode(hash+':'+photo.edge.engineBuildHash+':'+await digest(await photo.blob.arrayBuffer())).buffer):hash;
  const collectorPath=immutableCollectorOriginals&&decodeURIComponent(source.pathname).slice(prefix.length).startsWith('originals/');
  const path=collectorPath?itemId+'/originals/hoover_'+derivativeHash.slice(0,20)+'_'+photo.version+'.png':itemId+'/hoover_'+derivativeHash.slice(0,20)+'_'+photo.version+'.png';
  await verify();const uploaded=await client.storage.from('item-images').upload(path,photo.blob,{contentType:'image/png',upsert:!collectorPath});if(uploaded.error){if(!collectorPath||!(/already exists|duplicate/i.test(uploaded.error.message)))throw new Error(uploaded.error.message);const existing=await client.storage.from('item-images').download(path);if(existing.error||!existing.data||await digest(await existing.data.arrayBuffer())!==await digest(await photo.blob.arrayBuffer()))throw new Error('Prepared image retry could not verify bytes.');}
  const enhancedUri=client.storage.from('item-images').getPublicUrl(path).data.publicUrl;
  const whitePath=path.replace(/\.png$/,'_white.png'),white=await whiteCanvasPng(photo);
  await verify();const whiteUpload=await client.storage.from('item-images').upload(whitePath,white,{contentType:'image/png',upsert:!collectorPath});if(whiteUpload.error){if(!collectorPath||!(/already exists|duplicate/i.test(whiteUpload.error.message)))throw new Error(whiteUpload.error.message);const existing=await client.storage.from('item-images').download(whitePath);if(existing.error||!existing.data||await digest(await existing.data.arrayBuffer())!==await digest(await white.arrayBuffer()))throw new Error('White export retry could not verify bytes.');}
  const whiteUri=client.storage.from('item-images').getPublicUrl(whitePath).data.publicUrl;
  let thumbnailUri:string|undefined;
  try{const thumb=await thumbnailPng(photo),thumbPath=path.replace(/\.png$/,'_thumb.png');await verify();const thumbUpload=await client.storage.from('item-images').upload(thumbPath,thumb,{contentType:'image/png',upsert:!collectorPath});if(!thumbUpload.error)thumbnailUri=client.storage.from('item-images').getPublicUrl(thumbPath).data.publicUrl;else if(collectorPath&&/already exists|duplicate/i.test(thumbUpload.error.message)){const existing=await client.storage.from('item-images').download(thumbPath);if(existing.data&&await digest(await existing.data.arrayBuffer())===await digest(await thumb.arrayBuffer()))thumbnailUri=client.storage.from('item-images').getPublicUrl(thumbPath).data.publicUrl;}}catch{/* optional thumbnail failure cannot invalidate the verified full PNG */}
  const metadata={status:'ready',version:photo.version,originalUri,enhancedUri,sourceHash:hash,width:photo.width,height:photo.height,warnings:photo.warnings,...(photo.edge?{edge:photo.edge}:{}),background:'transparent',method:'pixel-hoover',whiteCanvasVersion:'white-square-v1',whiteUri,...(thumbnailUri?{thumbnailUri}:{})};
  if(localHooverPresentation(originalUri,metadata,'white')!==whiteUri)throw new Error('Local presentation URL could not be verified.');
  for(const oldKey of Object.keys(entries))if(obj(entries[oldKey]).originalUri===originalUri)delete entries[oldKey];
  entries[key]=metadata;expected[key]=metadata;
 }
 await verify();const saved=await client.from('items').update({attributes:{...attrs,_numispath_pixel_hoover:entries,_smart_studio_images:smart}}).eq('id',itemId).eq('tenant_id',tenantId).eq('updated_at',initial.data.updated_at).select('id').maybeSingle();
 if(saved.error||!saved.data)throw new Error(saved.error?.message||'Originals saved; item changed before studio association.');
 await verify();const verified=await read();if(verified.error||!verified.data||JSON.stringify(verified.data.media)!==JSON.stringify(media))throw new Error('Original-photo readback changed.');
 const linked=obj(obj(verified.data.attributes)._numispath_pixel_hoover);
 for(const [key,value] of Object.entries(expected)){const actual=obj(linked[key]);if(actual.originalUri!==value.originalUri||actual.enhancedUri!==value.enhancedUri||actual.sourceHash!==value.sourceHash||actual.whiteUri!==value.whiteUri||actual.thumbnailUri!==value.thumbnailUri)throw new Error('Studio association readback failed.');}
 const verifiedSmart=obj(obj(verified.data.attributes)._smart_studio_images);
 for(const [key,value] of Object.entries(sharedExpected)){const actual=obj(verifiedSmart[key]);if(!usableNumisEdge(actual)||actual.originalUri!==value.originalUri||actual.runId!==value.runId||actual.transparentUri!==value.transparentUri||actual.enhancedUri!==value.enhancedUri)throw new Error('Shared NumisEdge association readback failed.');}
 return verified.data;
 });
}

