import type { SupabaseClient } from '@supabase/supabase-js';
import type { LocalCoinAttempt } from '@/types/localCoinPhoto';
const obj=(value:unknown):Record<string,unknown>=>value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
const digest=async(value:ArrayBuffer)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',value)),b=>b.toString(16).padStart(2,'0')).join('');
export type HooverLinkSlot={originalUri:string;original:Blob;photo:Extract<LocalCoinAttempt,{status:'ready'}>};
export function localHooverPresentation(original:string,value:unknown):string|undefined {
 const x=obj(value);if(x.status!=='ready'||x.originalUri!==original||x.method!=='pixel-hoover'||x.background!=='transparent'||!/^pixel-hoover-quad-\d+\.\d+\.\d+$/.test(String(x.version))||typeof x.enhancedUri!=='string'||!/^[a-f0-9]{64}$/.test(String(x.sourceHash)))return;
 try{
  const src=new URL(original),dst=new URL(x.enhancedUri),base=decodeURIComponent(src.pathname).slice(0,decodeURIComponent(src.pathname).lastIndexOf('/')+1);
  if(src.protocol==='https:'&&dst.origin===src.origin&&!dst.search&&!dst.hash&&base.includes('/storage/v1/object/public/item-images/')&&decodeURIComponent(dst.pathname).startsWith(base)&&/\/(?:obverse_|reverse_)?hoover_[a-f0-9]{20}_pixel-hoover-quad-\d+\.\d+\.\d+\.png$/.test(dst.pathname))return x.enhancedUri;
 }catch{return;}
}
/** Only verified original-linked metadata; existing media stays untouched. */
export async function persistLocalHoover(client:SupabaseClient,tenantId:string,itemId:string,slots:readonly HooverLinkSlot[],verify:()=>Promise<void>):Promise<Record<string,unknown>> {
 if(!slots.length)throw new Error('No local cutout to save.');
 const read=()=>client.from('items').select('*').eq('id',itemId).eq('tenant_id',tenantId).maybeSingle();
 await verify();const initial=await read();if(initial.error||!initial.data?.updated_at||!Array.isArray(initial.data.media))throw new Error('Original item pictures could not be verified.');
 const media=[...initial.data.media],attrs=obj(initial.data.attributes),entries={...obj(attrs._numispath_pixel_hoover)},expected:Record<string,Record<string,unknown>>={};
 for(const {originalUri,original,photo} of slots){
  if(!media.includes(originalUri)||photo.blob.type!=='image/png'||!/^pixel-hoover-quad-\d+\.\d+\.\d+$/.test(photo.version))throw new Error('Original photo or local cutout association changed.');
  const source=new URL(originalUri),prefix='/storage/v1/object/public/item-images/'+itemId+'/';
  if(source.protocol!=='https:'||!decodeURIComponent(source.pathname).startsWith(prefix)||source.search||source.hash)throw new Error('Original is not in the existing item-scoped image bucket.');
  const hash=await digest(await original.arrayBuffer()),key=await digest(new TextEncoder().encode(originalUri).buffer);
  const path=itemId+'/hoover_'+hash.slice(0,20)+'_'+photo.version+'.png';
  await verify();const uploaded=await client.storage.from('item-images').upload(path,photo.blob,{contentType:'image/png',upsert:true});if(uploaded.error)throw new Error(uploaded.error.message);
  const enhancedUri=client.storage.from('item-images').getPublicUrl(path).data.publicUrl;
  const metadata={status:'ready',version:photo.version,originalUri,enhancedUri,sourceHash:hash,width:photo.width,height:photo.height,warnings:photo.warnings,background:'transparent',method:'pixel-hoover'};
  if(!localHooverPresentation(originalUri,metadata))throw new Error('Local presentation URL could not be verified.');
  entries[key]=metadata;expected[key]=metadata;
 }
 await verify();const saved=await client.from('items').update({attributes:{...attrs,_numispath_pixel_hoover:entries}}).eq('id',itemId).eq('tenant_id',tenantId).eq('updated_at',initial.data.updated_at).select('id').maybeSingle();
 if(saved.error||!saved.data)throw new Error(saved.error?.message||'Originals saved; item changed before studio association.');
 await verify();const verified=await read();if(verified.error||!verified.data||JSON.stringify(verified.data.media)!==JSON.stringify(media))throw new Error('Original-photo readback changed.');
 const linked=obj(obj(verified.data.attributes)._numispath_pixel_hoover);
 for(const [key,value] of Object.entries(expected)){const actual=obj(linked[key]);if(actual.originalUri!==value.originalUri||actual.enhancedUri!==value.enhancedUri||actual.sourceHash!==value.sourceHash)throw new Error('Studio association readback failed.');}
 return verified.data;
}
