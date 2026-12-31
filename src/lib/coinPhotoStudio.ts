import {usableManualPrecision,usableNumisEdge} from '@swish/lib/numisEdgeContract';
// Browser adapter for the existing SWISH main BackgroundErase endpoint.
// No provider credentials, new backend, generative editing or local white-pixel masking.
import type { SupabaseClient } from '@supabase/supabase-js';
export type StudioScope={userId:string;tenantId:string};
export type StudioRecord=Record<string,unknown>;
export type StudioPhoto={version:string;status:'ready';originalUri:string;enhancedUri:string;sourceHash:string;cacheKey:string;confidence:number;warnings:string[];quality:StudioRecord};
export type StudioAttempt={status:'ready';photo:StudioPhoto}|{status:'fallback';message:string};
const obj=(x:unknown):StudioRecord=>x&&typeof x==='object'&&!Array.isArray(x)?x as StudioRecord:{};
const version='backgrounderase-3.0.0';
const checks=['validPng','dimensionsUnchanged','foregroundPresent','transparencyPresent'];
const hash=async(bytes:Uint8Array)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new Uint8Array(bytes).buffer)),b=>b.toString(16).padStart(2,'0')).join('');
export async function sourceHash(data:string){const match=/^data:image\/(?:jpeg|jpg|png);base64,([A-Za-z0-9+/=]+)$/i.exec(data);if(!match||data.length>3_000_000)throw new Error('Unsupported photo processing copy.');return hash(Uint8Array.from(atob(match[1]),c=>c.charCodeAt(0)));}
export function validStudio(raw:unknown,scope:StudioScope,expectedHash:string,originalUri:string):StudioPhoto|null{
 const r=obj(raw),q=obj(r.quality),c=obj(q.checks);
 if(r.version!==version||r.status!=='ready'||r.sourceHash!==expectedHash||!/^[a-f0-9]{64}$/.test(String(r.cacheKey))||q.method!=='backgrounderase'||q.provider!=='BackgroundErase'||!checks.every(k=>c[k]===true)||!['transparent','white_centered'].includes(String(q.background)))return null;
 if(q.background==='white_centered'&&q.presentationVersion!=='coin-white-centered-v2-fill-canvas')return null;
 if(typeof r.enhancedUri!=='string')return null;
 try{const u=new URL(r.enhancedUri);const expected='/storage/v1/object/public/item-images/'+scope.tenantId+'/studio/'+scope.userId+'/coins/'+r.cacheKey+'/presentation.png';if(u.protocol!=='https:'||u.username||u.password||decodeURIComponent(u.pathname)!==expected||u.search||u.hash)return null;}catch{return null;}
 return {version,status:'ready',originalUri,enhancedUri:r.enhancedUri,sourceHash:expectedHash,cacheKey:String(r.cacheKey),confidence:0,warnings:Array.isArray(r.warnings)?r.warnings.filter((w):w is string=>typeof w==='string'):[],quality:q};
}
const attempts=new WeakMap<SupabaseClient,Map<string,Promise<StudioAttempt>>>();
export async function prepareStudioPhoto(client:SupabaseClient,scope:StudioScope,originalUri:string,imageDataUrl:string,verify:()=>Promise<void>,signal:AbortSignal,retry=false):Promise<StudioAttempt>{
 const fallback=(message:string):StudioAttempt=>({status:'fallback',message});
 try{
  if(signal.aborted)return fallback('Photo preparation cancelled.');
  await verify();const digest=await sourceHash(imageDataUrl);
  if(signal.aborted)return fallback('Photo preparation cancelled.');
  let cache=attempts.get(client);if(!cache){cache=new Map();attempts.set(client,cache);}
  const key=[scope.userId,scope.tenantId,digest].join(':');
  let work=cache.get(key);
  if(work&&retry&&(await work).status==='fallback'){cache.delete(key);work=undefined;}
  if(signal.aborted)return fallback('Photo preparation cancelled.');
  if(!work){
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),65_000);
   work=(async():Promise<StudioAttempt>=>{
    try{
     // Do not automatically retry a paid provider request, including on timeout.
     const {data,error}=await client.functions.invoke('swish-coin-image-enhance',{body:{imageDataUrl,tenantId:scope.tenantId,nicheId:'coins'},signal:controller.signal});
     if(error||controller.signal.aborted)return fallback('Background removal unavailable. Original retained.');
     const photo=validStudio(data,scope,digest,originalUri);
     return photo?{status:'ready',photo}:fallback('The shared worker did not return a validated coin presentation. Original retained.');
    }catch{return fallback('Background removal unavailable. Original retained.');}
    finally{clearTimeout(timer);}
   })();
   cache.set(key,work);
   // Failed attempts remain cached for this browser session; retry requires an explicit tap.
  }
  const result=await work;if(signal.aborted)return fallback('Photo preparation cancelled.');await verify();
  return result.status==='ready'?{status:'ready',photo:{...result.photo,originalUri}}:result;
 }catch{return fallback('Could not verify the coin workspace or photograph. Original retained.');}
}
// Persist only server-validated metadata against the actual saved originals.
// CAS and readback preserve concurrent seller changes, original ordering and eBay selections.
export async function linkCoinStudio(client:SupabaseClient,scope:StudioScope,id:string,slots:readonly {index:number;photo:StudioPhoto;originalUri?:string}[],verify:()=>Promise<void>,signal:AbortSignal){
 if(!slots.length)return;
 const check=async()=>{if(signal.aborted)throw new Error('Photo linking cancelled.');await verify();if(signal.aborted)throw new Error('Photo linking cancelled.');};
 const read=()=>client.from('items').select('id,tenant_id,media,attributes,updated_at').eq('tenant_id',scope.tenantId).eq('id',id).abortSignal(signal).maybeSingle();
 await check();const fresh=await read();const row=fresh.data;
 if(fresh.error||!row?.updated_at||!Array.isArray(row.media)||row.media.length<2)throw new Error('Saved original pair could not be confirmed.');
 const originals=[...row.media],attrs=obj(row.attributes),entries={...obj(attrs._smart_studio_images)},expected:Record<string,StudioPhoto>={};
 for(const {index,photo,originalUri} of slots){
  if(index!==0&&index!==1)throw new Error('Invalid coin face.');
  const original=originalUri??originals[index];if(typeof original!=='string'||!originals.includes(original)||!validStudio(photo,scope,photo.sourceHash,original))throw new Error('Presentation provenance not verified.');
  // New NumisPath captures upload originals in a fixed two-face order under this item ID.
  const u=new URL(original);const face=index===0?'obverse':'reverse';const path=decodeURIComponent(u.pathname);const prefix='/storage/v1/object/public/item-images/'+id+'/';if(!path.startsWith(prefix)||!new RegExp('^\\d+_'+face+'\\.[a-zA-Z0-9]+$').test(path.slice(prefix.length)))throw new Error('Original association changed.');
  const slot=index===0?'obverse':'reverse';expected[slot]={...photo,originalUri:original};entries[slot]=expected[slot];
 }
 await check();
 const write=await client.from('items').update({attributes:{...attrs,_smart_studio_images:entries}}).eq('tenant_id',scope.tenantId).eq('id',id).eq('updated_at',row.updated_at).select('id').abortSignal(signal).maybeSingle();
 if(write.error||!write.data)throw new Error('Coin record changed; original saved, photo link not confirmed.');
 await check();const verified=await read(),stored=obj(obj(verified.data?.attributes)._smart_studio_images);
 if(verified.error||JSON.stringify(verified.data?.media)!==JSON.stringify(originals)||Object.entries(expected).some(([key,value])=>obj(stored[key]).originalUri!==value.originalUri||obj(stored[key]).enhancedUri!==value.enhancedUri||obj(stored[key]).sourceHash!==value.sourceHash))throw new Error('Photo association readback could not be verified.');
}
export function preferredCoinPhoto(item:StudioRecord):string|undefined{
 const original=Array.isArray(item.media)?item.media.find((x):x is string=>typeof x==='string'&&x.startsWith('https://')):undefined;if(!original)return undefined;
 const preference=obj(obj(item.attributes)._numispath_photo_choices)[original];if(preference==='original')return original;
 const choices=Object.values(obj(obj(item.attributes)._smart_studio_images)).map(obj).filter(x=>x.originalUri===original);const shared=choices.find(x=>usableManualPrecision(x)&&x.manualPreferred!==false)??choices.find(usableNumisEdge);if(shared)return String(preference==='white'?shared.enhancedUri:shared.transparentUri);
 const local=Object.values(obj(obj(item.attributes)._numispath_pixel_hoover)).map(obj).find(x=>{
  if(x.status!=='ready'||x.originalUri!==original||x.method!=='pixel-hoover'||x.background!=='transparent'||!/^pixel-hoover-quad-\d+\.\d+\.\d+$/.test(String(x.version))||typeof x.enhancedUri!=='string'||!/^\w{64}$/.test(String(x.sourceHash)))return false;
  try{const src=new URL(original),dst=new URL(x.enhancedUri);return src.protocol==='https:'&&dst.origin===src.origin&&!dst.search&&!dst.hash&&decodeURIComponent(dst.pathname).startsWith(decodeURIComponent(src.pathname).slice(0,decodeURIComponent(src.pathname).lastIndexOf('/')+1))&&/\/(?:obverse_|reverse_)?hoover_[a-f0-9]{20}_pixel-hoover-quad-\d+\.\d+\.\d+\.png$/.test(dst.pathname);}catch{return false;}
 });
 if(local)return String(local.enhancedUri);
 const entries=Object.values(obj(obj(item.attributes)._smart_studio_images)).map(obj);
 const match=entries.find(x=>x.originalUri===original&&x.version===version&&x.status==='ready'&&obj(x.quality).method==='backgrounderase'&&obj(x.quality).provider==='BackgroundErase'&&checks.every(k=>obj(obj(x.quality).checks)[k]===true)&&typeof x.enhancedUri==='string'&&x.enhancedUri.startsWith('https://'));
 return match?String(match.enhancedUri):original;
}

/** Prefer a verified same-origin small transparent PNG; never request an original for the cabinet. */
export function preferredCoinThumbnail(item:StudioRecord):string|undefined{
 const original=Array.isArray(item.media)?item.media.find((x):x is string=>typeof x==='string'&&x.startsWith('https://')):undefined;
 const prepared=preferredCoinPhoto(item);if(!original||!prepared||prepared===original||!/\.png$/i.test(prepared))return;
 const local=Object.values(obj(obj(item.attributes)._numispath_pixel_hoover)).map(obj).find(x=>x.originalUri===original&&x.enhancedUri===prepared&&x.background==='transparent');
 if(local&&typeof local.thumbnailUri==='string'){
  try{const a=new URL(prepared),b=new URL(local.thumbnailUri);if(a.origin===b.origin&&b.pathname===a.pathname.replace(/\.png$/,'_thumb.png')&&!b.search&&!b.hash&&!b.username&&!b.password)return b.href;}catch{/* full processed PNG is still valid */}
 }
 // Legacy processed PNG remains available until a thumbnail is generated.
 return prepared;
}
