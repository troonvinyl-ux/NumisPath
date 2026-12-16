import { getBackend } from '@/lib/backend';
import { nativeSwishClient, NATIVE_COIN_SPECIALISTS } from '@/lib/nativeSwishInventory';
export type RecordData = Record<string, unknown>;
export const record = (v: unknown): RecordData => v && typeof v === 'object' && !Array.isArray(v) ? v as RecordData : {};
export const specialists = NATIVE_COIN_SPECIALISTS;
/** Broad native module counts include adjacent specialists; the NumisPath cabinet is strictly coins. */
export const NUMISPATH_COIN_SPECIALISTS = ['coins','islamic_silver','coins_uk','coins_world','coins_currency','numismatic'] as const;
export type CoinEntry = {id:string; tab:string; item:RecordData; listing:RecordData; sortAt:string};
export type Scope = {userId:string; tenantId:string; owner?:boolean; nicheIds?:string[]; verifiedAt?:number};
const fail = (error: unknown) => {if(error) throw new Error(String(record(error).message || error));};
// SWISH main resolves primary tenant, verifies owner/subscriber access, then activates Coins.
const deadline=()=>{const controller=new AbortController();setTimeout(()=>controller.abort(),12000);return controller.signal;};
let activation: {userId:string;promise:Promise<Scope>}|null=null;
async function assertSession(userId:string){const s=await getBackend().auth.getSession();fail(s.error);if(s.data.session?.user.id!==userId)throw new Error('Your SWISH session changed. Sign in again.');}
export async function verifyScope(scope:Scope) {
 const sb=getBackend();await assertSession(scope.userId);
 const current=await sb.rpc('swish_current_module').abortSignal(deadline());if(current.error)throw new Error('Coin workspace readback: '+current.error.message);
 if(current.data?.tenant_id!==scope.tenantId || current.data?.niche_id!=='coins')throw new Error('SWISH coin workspace changed. Retry workspace.');
}
export async function coinScope():Promise<Scope> {
 const sb=getBackend(),s=await sb.auth.getSession();fail(s.error);const userId=s.data.session?.user.id;
 if(!userId)throw new Error('Sign in with your existing SWISH account.');
 if(activation?.userId===userId)return activation.promise;
 const promise=(async()=>{
  const service=nativeSwishClient(sb),tenant=await service.resolvePrimaryTenant(userId);
  const membership=await service.openCoinWorkspace(userId,tenant.id);
  await assertSession(userId);
  return {userId,tenantId:tenant.id,owner:membership.owner,nicheIds:membership.nicheIds,verifiedAt:membership.verifiedAt};
 })();
 activation={userId,promise};try{return await promise;}finally{if(activation?.promise===promise)activation=null;}
}
// React Query passes QueryFunctionContext to queryFn. The compatibility entry
// point deliberately takes no arguments; context must never be treated as Scope.
export async function readCoins():Promise<CoinEntry[]> {
 return readCoinsForScope(await coinScope());
}
export async function readCoinsForScope(scope:Scope):Promise<CoinEntry[]> {
 if(!scope||typeof scope.userId!=='string'||!scope.userId||typeof scope.tenantId!=='string'||!scope.tenantId)throw new Error('Verified SWISH account and tenant required for inventory.');
 await verifyScope(scope);
 const result=await nativeSwishClient(getBackend()).loadInventoryView(scope.tenantId,'coins');
 if(result.error||!result.canonicalCounts)throw new Error(result.error||'Native inventory counts unavailable.');
 await verifyScope(scope);
 return result.items.filter(row=>(NUMISPATH_COIN_SPECIALISTS as readonly string[]).includes(String(row.item.specialist_id))).map(row=>{if(!row.inventoryTab||row.item.tenant_id&&row.item.tenant_id!==scope.tenantId||row.listing?.tenant_id&&row.listing.tenant_id!==scope.tenantId)throw new Error('Canonical inventory scope mismatch.');return {id:row.id,tab:row.inventoryTab,item:row.item,listing:row.listing||{},sortAt:row.sortAt};});
}

export async function identifyCoin(scope:Scope, images:string[], weight?:number, diameter?:number, islamic=false, suppliedReference=''){
 await verifyScope(scope);const specialistId=islamic?'islamic_silver':'coins';
 const match=/^(?:N\s*#?\s*)?([1-9]\d{0,8})$/i.exec(suppliedReference.trim())||/^https:\/\/(?:en\.)?numista\.com\/catalogue\/pieces([1-9]\d{0,8})\.html(?:[?#].*)?$/.exec(suppliedReference.trim());
 if(suppliedReference.trim()&&!match)throw new Error('Enter a valid Numista N# or catalogue URL.');
 const numista=match?Number(match[1]):null,ref=numista?'N#'+numista:'',url=numista?'https://en.numista.com/catalogue/pieces'+numista+'.html':'';
 const referenceFields=numista?{catalogueNumber:ref,numistaN:ref,numista_n:ref,numistaTypeId:numista,numistaReference:url,numistaUrl:url,customNotes:'Seller-supplied Numista '+ref+': '+url+'. Resolve exact catalogue record and compare both coin faces and measurements; this is not physical authentication.'}:{};
 const result=await getBackend().functions.invoke(islamic?'swish-islamic-identify':'swish-identify',{body:{images,imageLabels:['obverse','reverse'],existingImageUrls:[],tenantId:scope.tenantId,tenant_id:scope.tenantId,nicheId:'coins',specialistId,acquisitionContext:'NumisPath two-face coin identification',knownAttributes:{weight,weight_g:weight,diameter,diameter_mm:diameter,...referenceFields},reference_url:url||undefined,weight,weight_g:weight,diameter,diameter_mm:diameter,specialist:islamic}});
 fail(result.error);await verifyScope(scope);
 const outer=record(result.data),inner=record(outer.result),body=Object.keys(inner).length?inner:outer;
 if(outer.error||outer.success===false||body.error||body.success===false||(!numista&&(outer.unable_to_identify===true||body.unable_to_identify===true)))throw new Error(String(outer.error||body.error||'No reliable identification returned.'));
 const candidates=(Array.isArray(body.candidates)&&body.candidates.length?body.candidates:[body.identification||body]).map(record).filter(c=>typeof (c.title||c.canonicalTitle||c.denomination)==='string');
 if(numista){const v=record(outer.numistaVerification||body.numistaVerification||record(body.identification).numistaVerification);const exact=String(v.typeId||v.numistaN||v.numistaId).replace(/^N#/i,'')===String(numista)&&Array.isArray(v.matchFactors)&&v.matchFactors.some(x=>typeof x==='string'&&x.includes('Exact user-supplied catalogue reference '+ref+' retrieved directly from Numista API'));const title=exact&&typeof v.title==='string'?v.title:'Seller-supplied Numista reference '+ref+' — catalogue not verified';return {candidates:[{title,reference:ref,numista_type_id:numista,numista_url:url,_numista_reference_source:'seller_reference',confidence:0.2,...(exact?{denomination:v.denomination,country:v.country,metal:v.composition}:{}),warnings:['Compare the original photographs and measurements with the exact catalogue record; a reference is not physical authentication.']}],raw:outer,specialistId};}
 if(!candidates.length)throw new Error('No identifiable candidate returned. Retake the photographs or review manually.');
 return {candidates, raw:outer, specialistId};
}
export async function valueCoin(scope:Scope,candidate:RecordData,specialistId:string){
 await verifyScope(scope);
 const result=await getBackend().functions.invoke('swish-market-value',{body:{tenantId:scope.tenantId,title:String(candidate.title||candidate.canonicalTitle||candidate.denomination),specialistId,attributes:candidate,identificationConfidence:candidate.confidence,applyToItem:false}});
 fail(result.error);await verifyScope(scope);const data=record(result.data);if(data.error||data.success===false||data.data_unavailable===true)throw new Error(String(data.error||'Market data unavailable.'));return data;
}
export async function saveCoin(scope:Scope,id:string,candidate:RecordData,raw:RecordData,specialistId:string,files:Blob[],weight?:number,diameter?:number){
 const sb=getBackend();await verifyScope(scope);
 if(!specialists.includes(specialistId)||files.length!==2)throw new Error('Invalid coin evidence.');
 const existing=await sb.from('items').select('id').eq('tenant_id',scope.tenantId).eq('id',id).maybeSingle();fail(existing.error);
 if(!existing.data){
  const confidence=typeof candidate.confidence==='number'&&candidate.confidence>=0&&candidate.confidence<=1?candidate.confidence:0;
  const inserted=await sb.from('items').insert({id,tenant_id:scope.tenantId,canonical_title:String(candidate.title||candidate.canonicalTitle||candidate.denomination),description:String(candidate.description||''),specialist_id:specialistId,status:confidence>=0.5?'identified':'review_required',disposition_decision:'pending',condition:'Used',identification_confidence:confidence,identification_source:'detected',media:[],tags:['numispath'],acquired_cost:0,weight_grams:weight??null,dimensions_mm:diameter?{diameter}:{},material:String(candidate.metal||candidate.alloy||''),country_of_origin:String(candidate.country||''),denomination:String(candidate.denomination||''),catalogue_number:String(candidate.reference||''),attributes:{...candidate,source_scan:{confirmed_candidate:candidate,all_candidates:raw,confirmed_at:new Date().toISOString()}},warnings:confidence<0.5?['Identification confidence is low; manual review required.']:[]}).select('id').single();fail(inserted.error);
 }
 const urls:string[]=[];
 for(let i=0;i<files.length;i++){await verifyScope(scope);const file=files[i],ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';const path=id+'/'+(i+1)+'_'+(i===0?'obverse':'reverse')+'.'+ext;
  const uploaded=await sb.storage.from('item-images').upload(path,file,{upsert:true,contentType:file.type});fail(uploaded.error);urls.push(sb.storage.from('item-images').getPublicUrl(path).data.publicUrl);
 }
 await verifyScope(scope);
 const updated=await sb.from('items').update({media:urls}).eq('tenant_id',scope.tenantId).eq('id',id).select('id').single();fail(updated.error);return id;
}

/** Link locally generated presentations to the existing original pair;
 * never replace media, attribution, eBay selections or tenant ownership. */
export async function saveHooverStudio(scope:Scope,id:string,slots:readonly {index:number;photo:Extract<import('@/types/localCoinPhoto').LocalCoinAttempt,{status:'ready'}>;original:Blob}[]){
 const sb=getBackend();await verifyScope(scope);
 const read=()=>sb.from('items').select('id,tenant_id,media,attributes,updated_at').eq('tenant_id',scope.tenantId).eq('id',id).maybeSingle();
 const fresh=await read();fail(fresh.error);const row=fresh.data;
 if(!row||!row.updated_at||!Array.isArray(row.media)||row.media.length!==2)throw new Error('Saved original pair unavailable.');
 const media=[...row.media],attrs=record(row.attributes),entries={...record(attrs._numispath_pixel_hoover)};
 for(const {index,photo,original} of slots){
  if((index!==0&&index!==1)||photo.blob.type!=='image/png'||!/^pixel-hoover-quad-\d+\.\d+\.\d+$/.test(photo.version))throw new Error('Invalid local studio presentation.');
  const face=index===0?'obverse':'reverse',originalUri=media[index];if(typeof originalUri!=='string')throw new Error('Original photo association unavailable.');
  const base=new URL(originalUri);const prefix='/storage/v1/object/public/item-images/'+id+'/';
  if(base.protocol!=='https:'||!decodeURIComponent(base.pathname).startsWith(prefix+(index+1)+'_'+face+'.'))throw new Error('Original photo association changed.');
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await original.arrayBuffer())),v=>v.toString(16).padStart(2,'0')).join('');
  const path=id+'/'+face+'_hoover_'+hash.slice(0,20)+'_'+photo.version+'.png';
  await verifyScope(scope);const uploaded=await sb.storage.from('item-images').upload(path,photo.blob,{contentType:'image/png',upsert:true});fail(uploaded.error);
  const enhancedUri=sb.storage.from('item-images').getPublicUrl(path).data.publicUrl;
  entries[face]={status:'ready',version:photo.version,originalUri,enhancedUri,sourceHash:hash,width:photo.width,height:photo.height,warnings:photo.warnings,background:'transparent',method:'pixel-hoover'};
 }
 await verifyScope(scope);const updated=await sb.from('items').update({attributes:{...attrs,_numispath_pixel_hoover:entries}}).eq('tenant_id',scope.tenantId).eq('id',id).eq('updated_at',row.updated_at).select('id').maybeSingle();fail(updated.error);if(!updated.data)throw new Error('Originals saved; record changed before studio linking.');
 const verified=await read();fail(verified.error);if(JSON.stringify(verified.data?.media)!==JSON.stringify(media))throw new Error('Original pair changed during studio linking.');
 const linked=record(record(verified.data?.attributes)._numispath_pixel_hoover);
 for(const {index} of slots){const face=index===0?'obverse':'reverse';if(record(linked[face]).enhancedUri!==record(entries[face]).enhancedUri)throw new Error('Studio link readback failed.');}
}
