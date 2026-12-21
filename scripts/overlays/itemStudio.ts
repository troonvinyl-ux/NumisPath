import { getSupabaseClientAsync } from '@/lib/supabase';
import { verifyModuleScope } from '@/lib/moduleScope';
import { itemPhotos } from '@/lib/itemPhotos';
import type { CoinPhotoPreparation } from '@/lib/coinStudioContract';
import {prepareSharedCoin as prepareLocalCoin} from '@/lib/sharedEdgeCoin';
import { persistLocalHoover,type HooverLinkSlot } from '@/lib/localHooverPersistence';
interface StudioRequest {userId:string;tenantId:string;itemId:string;original:string;signal:AbortSignal;force?:boolean;}
async function context(userId:string,tenantId:string,itemId:string,signal:AbortSignal){
 const client=await getSupabaseClientAsync();if(!client||!userId||!tenantId||!itemId)throw new Error('Open the verified coin workspace.');
 const verify=async()=>{if(signal.aborted)throw new Error('Photo preparation cancelled.');await verifyModuleScope(client,userId,tenantId,'coins');if(signal.aborted)throw new Error('Photo preparation cancelled.');};
 await verify();const result=await client.from('items').select('*').eq('id',itemId).eq('tenant_id',tenantId).maybeSingle();
 if(result.error||!result.data||!Array.isArray(result.data.media))throw new Error('Saved coin photos unavailable.');return {client,verify,item:result.data};
}
async function localSlot(itemId:string,originalUri:string,signal:AbortSignal,file?:Blob):Promise<HooverLinkSlot|undefined>{
 const u=new URL(originalUri);if(u.protocol!=='https:'||!decodeURIComponent(u.pathname).startsWith('/storage/v1/object/public/item-images/'+itemId+'/'))throw new Error('Original photo is not in the existing item image bucket.');
 let original=file;if(!original){const response=await fetch(originalUri,{signal});if(!response.ok)throw new Error('Original photograph unavailable.');original=await response.blob();}
 const photo=await prepareLocalCoin(original,signal);if(photo.status!=='ready')return;
 return {originalUri,original,photo};
}
export async function prepareItemStudioPhoto({userId,tenantId,itemId,original,signal,force=false}:StudioRequest):Promise<Record<string,unknown>>{
 const ctx=await context(userId,tenantId,itemId,signal);const existing=itemPhotos(ctx.item).find(p=>p.original===original);
 if(!existing)throw new Error('Choose a saved original photograph.');if(existing.prepared&&!force)return ctx.item;
 const slot=await localSlot(itemId,original,signal);if(!slot)throw new Error('Pixel Hoover could not verify the outline. Original retained.');
 try{return await persistLocalHoover(ctx.client,tenantId,itemId,[slot],ctx.verify);}finally{URL.revokeObjectURL(slot.photo.url);}
}
export async function prepareSavedCoinPhotos(userId:string,tenantId:string,itemId:string,originals:string[],sources?:ReadonlyMap<string,{file:Blob;slotId:string}>):Promise<CoinPhotoPreparation>{
 const fallback=(message:string):CoinPhotoPreparation=>({prepared:false,photos:originals,warnings:[message]});
 if(originals.length<2)return fallback('Original photographs retained; both faces are required.');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),90000),slots:HooverLinkSlot[]=[];
 try{
  const ctx=await context(userId,tenantId,itemId,controller.signal);
  const faces=sources?originals.filter(uri=>['obverse','reverse'].includes(sources.get(uri)?.slotId??'')):originals.slice(0,2);
  const primary=faces.length===2?faces:originals.slice(0,2);
  const results=await Promise.allSettled(primary.map(uri=>localSlot(itemId,uri,controller.signal,sources?.get(uri)?.file)));
  for(const r of results)if(r.status==='fulfilled'&&r.value)slots.push(r.value);
  let item:Record<string,unknown>=ctx.item;if(slots.length)item=await persistLocalHoover(ctx.client,tenantId,itemId,slots,ctx.verify);
  const images=itemPhotos(item,'white'),prepared=primary.every(uri=>images.some(p=>p.original===uri&&p.prepared));
  return {prepared,photos:originals.map(uri=>primary.includes(uri)?images.find(p=>p.original===uri)?.presentation??uri:uri),warnings:prepared?[]:['Pixel Hoover could not prepare every face. Original photographs remain available.'],item};
 }catch(error){return fallback(error instanceof Error?error.message:'Local photo preparation unavailable; originals retained.');}
 finally{clearTimeout(timer);slots.forEach(slot=>URL.revokeObjectURL(slot.photo.url));}
}
