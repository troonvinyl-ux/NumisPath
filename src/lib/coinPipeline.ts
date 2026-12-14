import type { SupabaseClient } from '@supabase/supabase-js';
import type { PhotoEvidence } from '@/lib/photography';
import { requireCoinAccess } from '@/lib/sharedSwish';

export type CoinCandidate = Record<string, unknown>;
const record=(x:unknown):CoinCandidate=>x&&typeof x==='object'&&!Array.isArray(x)?x as CoinCandidate:{};
const string=(x:unknown)=>typeof x==='string'?x.trim():'';
const number=(x:unknown)=>typeof x==='number'&&Number.isFinite(x)?x:null;
export function parseNumista(value:string):number|null {
 const text=value.trim();
 const m=/^(?:N\s*#?\s*)?([1-9]\d{0,8})$/i.exec(text)||/^https:\/\/(?:en\.)?numista\.com\/catalogue\/pieces([1-9]\d{0,8})\.html(?:[?#].*)?$/.exec(text);
 return m?Number(m[1]):null;
}
export function candidatesFromResponse(value:unknown):CoinCandidate[]{
 const outer=record(value),wrapper=record(outer.result);
 if(outer.success===false||outer.error||outer.unable_to_identify===true||wrapper.success===false||wrapper.unable_to_identify===true)return [];
 const body=Object.keys(wrapper).length?wrapper:outer;
 const entries=Array.isArray(body.candidates)&&body.candidates.length?body.candidates:[body.identification??body];
 return entries.map(record).filter(x=>string(x.title||x.name||x.denomination).length>0);
}
async function analysisCopy(file:File):Promise<string> {
 if(!file.size||!['image/jpeg','image/png','image/webp'].includes(file.type))throw new Error('Choose a valid JPEG, PNG or WebP photo.');
 const bitmap=await createImageBitmap(file);
 try {
  const scale=Math.min(1,1024/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const context=canvas.getContext('2d');if(!context)throw new Error('Camera image preparation is unavailable.');
  context.drawImage(bitmap,0,0,canvas.width,canvas.height);
  return canvas.toDataURL('image/jpeg',0.65);
 }finally{bitmap.close();}
}
export interface CoinCaptureInput { obverse:PhotoEvidence; reverse:PhotoEvidence; weight?:number; diameter?:number; reference?:string; notes?:string; }
export async function identifySharedCoin(client:SupabaseClient,input:CoinCaptureInput) {
 const access=await requireCoinAccess(client);
 if(!input.obverse.file||!input.reverse.file)throw new Error('Original coin photographs are missing. Retake both sides.');
 const referenceId=input.reference?parseNumista(input.reference):null;
 if(input.reference&&!referenceId)throw new Error('Enter a valid Numista N# or catalogue URL.');
 const images=[await analysisCopy(input.obverse.file),await analysisCopy(input.reverse.file)];
 const ref=referenceId?`N#${referenceId}`:undefined;
 const knownAttributes:CoinCandidate={
  ...(input.weight?{weight:input.weight,weight_g:input.weight}:{}),
  ...(input.diameter?{diameter:input.diameter,diameter_mm:input.diameter}:{}),
  ...(referenceId?{catalogueNumber:ref,numistaN:ref,numista_n:ref,numistaTypeId:referenceId,
    numistaReference:`https://en.numista.com/catalogue/pieces${referenceId}.html`,
    numistaUrl:`https://en.numista.com/catalogue/pieces${referenceId}.html`}:{}),
  customNotes:[referenceId?`Seller-supplied ${ref}; compare physical evidence, catalogue reference is not authentication.`:'',input.notes||''].filter(Boolean).join('\n'),
 };
 const payload={tenantId:access.tenantId,tenant_id:access.tenantId,nicheId:'coins',specialistId:'coins',
   images,imageLabels:['obverse','reverse'],existingImageUrls:[],knownAttributes,
   acquisitionContext:'NumisPath: identify both physical coin faces',
   ...(input.weight?{weight:input.weight,weight_g:input.weight}:{}),
   ...(input.diameter?{diameter:input.diameter,diameter_mm:input.diameter}:{}),
   ...(referenceId?{reference_url:`https://en.numista.com/catalogue/pieces${referenceId}.html`}:{}),
   notes:input.notes||undefined};
 const result=await client.functions.invoke('swish-identify',{body:payload});
 if(result.error)throw new Error('SWISH identification failed: '+result.error.message);
 const candidates=candidatesFromResponse(result.data);
 if(!candidates.length)throw new Error('SWISH returned no reviewable coin identification. Your originals were kept.');
 await requireCoinAccess(client);
 return {candidates,raw:result.data,tenantId:access.tenantId,referenceId};
}
export async function valueSharedCoin(client:SupabaseClient,candidate:CoinCandidate) {
 const access=await requireCoinAccess(client);
 const title=string(candidate.title||candidate.name||candidate.denomination);
 if(title.length<3)throw new Error('Review a usable coin attribution before valuing.');
 const response=await client.functions.invoke('swish-market-value',{body:{
  tenantId:access.tenantId,nicheId:'coins',specialistId:'coins',title,attributes:{
   reference:candidate.reference,year:candidate.year,country:candidate.country,
   denomination:candidate.denomination,metal:candidate.metal||candidate.composition}}});
 if(response.error)throw new Error('SWISH valuation failed: '+response.error.message);
 const root=record(response.data),value=record(root.valuation);
 if(root.success!==true||!Object.keys(value).length)throw new Error('SWISH returned no verified valuation data.');
 await requireCoinAccess(client);
 return value;
}
export interface CoinSaveInput { capture:CoinCaptureInput; candidate:CoinCandidate; raw:unknown; referenceId:number|null; itemId:string; }
export async function saveSharedCoin(client:SupabaseClient,input:CoinSaveInput):Promise<string>{
 const access=await requireCoinAccess(client),{capture,candidate,referenceId,itemId}=input;
 if(!/^[-a-f0-9]{36}$/i.test(itemId)||!capture.obverse.file||!capture.reverse.file)throw new Error('Capture or item identity is invalid.');
 const confidence=number(candidate.confidence)??0;
 const title=string(candidate.title||candidate.name||candidate.denomination)||'Unattributed coin';
 const metadata={weight:capture.weight||null,diameter:capture.diameter||null,notes:capture.notes||'',numista_number:referenceId?`N#${referenceId}`:null};
 const attrs:CoinCandidate={
   ...record(candidate.attributes),...candidate,
   source_scan:{confirmed_candidate:candidate,all_candidates:candidatesFromResponse(input.raw),service_used:'swish-identify',
    scan_metadata:metadata,scan_images:{},confirmed_at:new Date().toISOString()},
   ...(referenceId?{numista_number:`N#${referenceId}`,numista_n:`N#${referenceId}`,numista_type_id:String(referenceId),
      numista_reference:`https://en.numista.com/catalogue/pieces${referenceId}.html`,_numista_reference_source:'seller_reference'}:{}),
   ...(capture.weight?{supplied_weight_g:capture.weight}:{}),
   ...(capture.diameter?{supplied_diameter_mm:capture.diameter}:{}),
   custom_notes:capture.notes||'',
 };
 // Preselected UUID ensures a retry after an unknown response cannot create a second record.
 const existing=await client.from('items').select('id,tenant_id,specialist_id').eq('id',itemId).eq('tenant_id',access.tenantId).maybeSingle();
 if(existing.error)throw new Error('Could not verify the pending coin record: '+existing.error.message);
 if(existing.data&&existing.data.specialist_id!=='coins')throw new Error('The pending item ID belongs to a different specialist.');
 if(!existing.data){
   const row={id:itemId,tenant_id:access.tenantId,canonical_title:title,description:string(candidate.description),
    specialist_id:'coins',status:confidence>=0.5?'identified':'review_required',disposition_decision:'pending',
    condition:'Used',identification_confidence:confidence,identification_source:'detected',
    media:[],tags:['numispath'],acquired_cost:0,weight_grams:capture.weight||null,
    dimensions_mm:capture.diameter?{diameter:capture.diameter}:{},material:string(candidate.metal||candidate.composition),
    country_of_origin:string(candidate.country),denomination:string(candidate.denomination),
    catalogue_number:referenceId?`N#${referenceId}`:string(candidate.reference),attributes:attrs};
   const inserted=await client.from('items').insert(row).select('id').maybeSingle();
   if(inserted.error||!inserted.data) {
     const retryRead=await client.from('items').select('id').eq('id',itemId).eq('tenant_id',access.tenantId).maybeSingle();
     if(retryRead.error||!retryRead.data)throw new Error('Coin save was not confirmed. Keep this page open; do not start another coin. '+(inserted.error?.message||''));
   }
 }
 // Same item-images storage bucket and item-scoped path as SWISH Coin Flipper.
 const photos=[['obverse',capture.obverse.file],['reverse',capture.reverse.file]] as const;
 const savedUrls:Record<string,string>={};
 for(let i=0;i<photos.length;i++){
   const [side,file]=photos[i],ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';
   const path=`${itemId}/numispath_${i+1}_${side}.${ext}`;
   const uploaded=await client.storage.from('item-images').upload(path,file,{upsert:true,contentType:file.type});
   if(uploaded.error)throw new Error(`Coin record ${itemId} exists, but ${side} original upload failed: ${uploaded.error.message}. Retry saving this same coin.`);
   savedUrls[side]=client.storage.from('item-images').getPublicUrl(path).data.publicUrl;
 }
 await requireCoinAccess(client);
 const photoUrls=[savedUrls.obverse,savedUrls.reverse];
 const current=await client.from('items').select('id,media,attributes').eq('id',itemId).eq('tenant_id',access.tenantId).eq('specialist_id','coins').single();
 if(current.error||!current.data)throw new Error('Coin exists but media readback failed. Retry this same record.');
 const currentAttrs=record(current.data.attributes),scan=record(currentAttrs.source_scan);
 const media=[...new Set([...(Array.isArray(current.data.media)?current.data.media.filter((x:unknown):x is string=>typeof x==='string'):[]),...photoUrls])];
 const updated=await client.from('items').update({media,attributes:{...currentAttrs,source_scan:{...scan,scan_images:savedUrls}}})
   .eq('id',itemId).eq('tenant_id',access.tenantId).eq('specialist_id','coins').select('id,media').single();
 if(updated.error||!updated.data||!photoUrls.every(x=>(updated.data.media||[]).includes(x)))
    throw new Error('Coin saved, but both permanent photographs could not be verified. Retry this same record.');
 await requireCoinAccess(client);
 return itemId;
}
