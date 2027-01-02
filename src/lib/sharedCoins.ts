import { collectorMembership, type CollectorMembership } from '@/lib/collectorAccess';
import { getBackend } from '@/lib/backend';
import { precisionError } from '@/lib/precisionError';
import { ANALYSIS_IMAGE_LIMIT,isCollectionPhotoCopy,type NumistaAnalysisFace } from '@/lib/photography';
import { nativeSwishClient, NATIVE_COIN_SPECIALISTS } from '@/lib/nativeSwishInventory';
import {normalizeCoinCandidate,profileValuation,verifiedCatalogue,correctionFields,type Corrections} from '@/lib/coinProfile';
import { coinQuantity, recordedCoinEstimate } from '@/lib/collectionValuation';
export type RecordData = Record<string, unknown>;
export const record = (v: unknown): RecordData => v && typeof v === 'object' && !Array.isArray(v) ? v as RecordData : {};
export const specialists = NATIVE_COIN_SPECIALISTS;
/** Broad native module counts include adjacent specialists; the NumisPath cabinet is strictly coins. */
export const NUMISPATH_COIN_SPECIALISTS = ['coins','islamic_silver','coins_uk','coins_world','coins_currency','numismatic'] as const;
export type CoinEntry = {id:string; tab:string; item:RecordData; listing:RecordData; sortAt:string};
export type Scope = {userId:string; tenantId:string; owner?:boolean; nicheIds?:string[]; verifiedAt?:number; collector?:CollectorMembership};
const fail = (error: unknown) => {if(error) throw new Error(String(record(error).message || error));};
async function failService(error:unknown){
 if(!error)return;
 const context=record(error).context;
 if(context instanceof Response){
  const body=record(await context.clone().json().catch(()=>null));
  if(body.code==='COLLECTOR_RATE_LIMIT')throw new Error('Your free '+String(body.feature||'service')+' allowance has been reached. Try again after the '+String(body.bucket||'usage')+' limit resets.');
  if(typeof body.error==='string'){const code=typeof body.code==='string'?body.code:'';if(/^AI_(?:RESPONSE_TRUNCATED|RESPONSE_INVALID|RESULT_INCOMPLETE|TIMEOUT|NETWORK|UNAVAILABLE)$/.test(code))console.warn('SWISH identification service:',code,context.status);throw new Error(code?code+': '+body.error:body.error);}
 }
 fail(error);
}
// SWISH main resolves primary tenant, verifies owner/subscriber access, then activates Coins.
const deadline=()=>{const controller=new AbortController();setTimeout(()=>controller.abort(),12000);return controller.signal;};
let activation: {userId:string;promise:Promise<Scope>}|null=null;
async function assertSession(userId:string){const s=await getBackend().auth.getSession();fail(s.error);if(s.data.session?.user.id!==userId)throw new Error('Your SWISH session changed. Sign in again.');}
class CoinWorkspaceChangedError extends Error {}
export async function verifyScope(scope:Scope) {
 const sb=getBackend();await assertSession(scope.userId);
 const current=await sb.rpc('swish_current_module').abortSignal(deadline());if(current.error)throw new Error('Coin workspace readback: '+current.error.message);
 if(current.data?.tenant_id!==scope.tenantId || current.data?.niche_id!=='coins')throw new CoinWorkspaceChangedError('SWISH coin workspace changed. Retry workspace.');
}
export async function coinScope():Promise<Scope> {return resolveCoinScope();}
async function resolveCoinScope(expected?:Scope):Promise<Scope> {
 const sb=getBackend(),s=await sb.auth.getSession();fail(s.error);const userId=s.data.session?.user.id;
 if(!userId)throw new Error('Sign in to NumisPath.');
 if(expected&&expected.userId!==userId)throw new Error('Your SWISH session changed. Sign in again.');
 const checkExpected=(tenantId:string,collector:boolean)=>{if(expected&&(expected.tenantId!==tenantId||!!expected.collector!==collector))throw new CoinWorkspaceChangedError('SWISH coin workspace changed. Retry workspace.');};
 if(activation?.userId===userId){const current=await activation.promise;checkExpected(current.tenantId,!!current.collector);return current;}
 const promise=(async()=>{
  // Validate the actual authenticated user before requesting the server-owned collector grant.
  const identity=await sb.auth.getUser();if(identity.error)throw new Error('Account identity: '+identity.error.message);
  if(identity.data.user?.id!==userId)throw new Error('Your SWISH session changed. Sign in again.');
  if(!identity.data.user.email_confirmed_at)throw new Error('Verify your email before opening a coin workspace.');
  const account=await sb.rpc('swish_numis_collector_account').abortSignal(deadline());
  let collector:CollectorMembership|null=null;
  if(account.error){
   // Old deployments may not have the additive RPC; only established SWISH accounts can use the unchanged legacy path.
   // On a transient collector-service failure, an independently verified platform owner
   // can still open their existing RLS tenant through the authoritative Coins module.
   // Never recover a collector registration, an explicit denial, or an invalid/disabled grant.
   const registeredCollector=identity.data.user.user_metadata?.registration_source==='numispath';
   const message=String(account.error.message||'');
   const transient=!/access denied|entitlement required|permission denied|disabled|invalid jwt|unauthori[sz]ed|\b(?:401|403|42501)\b/i.test(message+' '+account.error.code)&&(/^(?:57014|PGRST003|499|502|503|504)$/.test(String(account.error.code))||/timeout|timed out|aborted|failed to fetch|network|connection pool|temporarily unavailable/i.test(message));
   if(registeredCollector)throw new Error('Collector account: '+message);
   if(account.error.code!=='PGRST202'){
    let verifiedOwner=false;
    if(transient){
     await assertSession(userId);
     const role=await sb.rpc('swish_is_platform_owner').abortSignal(deadline());
     await assertSession(userId);
     verifiedOwner=!role.error&&role.data===true;
    }
    if(!verifiedOwner)throw new Error('Collector account: '+message);
   }
  }else {try{collector=collectorMembership(account.data);}catch(error){throw new Error('Collector account: '+(error instanceof Error?error.message:'Invalid response'));}}
  const openNativeScope=async():Promise<Scope>=>{
   const service=nativeSwishClient(sb),tenant=await service.resolvePrimaryTenant(userId);
   checkExpected(tenant.id,false);
   const membership=await service.openCoinBrowseWorkspace(userId,tenant.id);
   await assertSession(userId);
   return {userId,tenantId:tenant.id,owner:membership.owner,nicheIds:membership.nicheIds,verifiedAt:membership.verifiedAt};
  };
  if(collector&&!collector.ebaySelling){
   await assertSession(userId);
   const role=await sb.rpc('swish_is_platform_owner').abortSignal(deadline());
   await assertSession(userId);
   if(!role.error&&role.data===true)return openNativeScope();
  }
  if(collector){
   checkExpected(collector.tenantId,true);
   await assertSession(userId);
   const opened=await sb.rpc('swish_open_module',{p_tenant_id:collector.tenantId,p_niche_id:'coins'}).abortSignal(deadline());
   if(opened.error)throw new Error('Coins module activation: '+opened.error.message);if(opened.data!==true)throw new Error('Your free coin workspace could not be authorised.');
   const scope:Scope={userId,tenantId:collector.tenantId,owner:false,nicheIds:['coins'],verifiedAt:Date.now(),collector};
   await verifyScope(scope);return scope;
  }
  return openNativeScope();
 })();
 activation={userId,promise};try{return await promise;}finally{if(activation?.promise===promise)activation=null;}
}
/** Collection READ recovery only. A cached workspace is not a fresh server grant.
 * Restore access once if the active module changed; never recover denials, timeouts,
 * account switches or writes. A new grant must match the original collection. */
async function verifyCollectionScope(scope:Scope) {
 try{await verifyScope(scope);return;}
 catch(error){if(!(error instanceof CoinWorkspaceChangedError))throw error;}
 await assertSession(scope.userId);
 const fresh=await resolveCoinScope(scope);
 if(fresh.userId!==scope.userId||fresh.tenantId!==scope.tenantId||!!fresh.collector!==!!scope.collector)
  throw new CoinWorkspaceChangedError('SWISH coin workspace changed. Retry workspace.');
 await verifyScope(scope);
}
// React Query passes QueryFunctionContext to queryFn. The compatibility entry
// point deliberately takes no arguments; context must never be treated as Scope.
export async function readCoins():Promise<CoinEntry[]> {
 return readCoinsForScope(await coinScope());
}
export async function readCoinsForScope(scope:Scope):Promise<CoinEntry[]> {
 if(!scope||typeof scope.userId!=='string'||!scope.userId||typeof scope.tenantId!=='string'||!scope.tenantId)throw new Error('Verified SWISH account and tenant required for inventory.');
 await verifyCollectionScope(scope);
 if(scope.collector){
  const rows:CoinEntry[]=[];
  for(let start=0;;start+=100){
   const page=await getBackend().from('items').select('*').eq('tenant_id',scope.tenantId).order('created_at',{ascending:false}).order('id',{ascending:false}).range(start,start+99).abortSignal(deadline());
   fail(page.error);if(!Array.isArray(page.data))throw new Error('Collection readback unavailable.');
   for(const item of page.data){
    if(item.tenant_id!==scope.tenantId||typeof item.id!=='string'||!NUMISPATH_COIN_SPECIALISTS.includes(item.specialist_id)||rows.some(r=>r.id===item.id))throw new Error('Coin collection scope mismatch.');
    rows.push({id:item.id,tab:'stock',item,listing:{},sortAt:String(item.created_at||'')});
   }
   if(page.data.length<100)break;
  }
  await verifyScope(scope);return rows;
 }
 const rows=await readSellerCollection(scope);
 await verifyScope(scope);
 return rows;
}

/** Same direct, scoped tables as SWISHFlip Listings. Read the item and listing
 * streams independently so collection-only coins are never hidden by an INNER JOIN.
 * No canonical inventory view, count/revision RPC, sales reconciliation or live eBay sync.
 * The view describes saved item/listing observations, not authoritative fulfilment. */
const SELLER_PAGE_SIZE=500;
const SELLER_LISTING_COLUMNS='id,item_id,tenant_id,marketplace_id,status,external_listing_id,publish_claim_id,ended_at,created_at,updated_at,items!inner(tenant_id,specialist_id)';
type BrowseResponse={data:unknown[]|null;error:unknown};
async function directBrowsePages(scope:Scope,stage:string,read:(start:number,end:number)=>PromiseLike<BrowseResponse>):Promise<RecordData[]>{
 const rows:RecordData[]=[],seen=new Set<string>();
 for(let offset=0;offset<50000;){
  await assertSession(scope.userId);
  let page:BrowseResponse;
  try{page=await read(offset,offset+SELLER_PAGE_SIZE-1);fail(page.error);}
  catch(error){throw new Error(stage+': '+(error instanceof Error?error.message:'Read unavailable.'));}
  if(!Array.isArray(page.data))throw new Error(stage+': Readback unavailable.');
  for(const value of page.data){const row=record(value);
   if(typeof row.id!=='string'||!row.id||row.tenant_id!==scope.tenantId||seen.has(row.id))throw new Error(stage+': Collection scope mismatch or duplicate records. Retry.');
   seen.add(row.id);rows.push(row);
  }
  // Match Swish Flip's bounded 500-row reads; stable ordering is specified on both queries.
  if(page.data.length<SELLER_PAGE_SIZE)return rows;
  offset+=page.data.length;
 }
 throw new Error(stage+': Collection exceeds the bounded read limit. Narrow your collection.');
}
const savedState=(value:unknown)=>String(value??'').trim().toLowerCase();
const isSavedLive=(row:RecordData)=>['active','live','published'].includes(savedState(row.status))&&/^\d{6,20}$/.test(String(row.external_listing_id??'').trim())&&!row.ended_at&&!row.publish_claim_id;
const isSavedSold=(row:RecordData)=>['sold','completed','fulfilled'].includes(savedState(row.status));
const isSavedDraft=(row:RecordData)=>!row.external_listing_id&&!row.ended_at&&!isSavedSold(row)&&!['ended','archived','cancelled','canceled'].includes(savedState(row.status));
const listingRank=(row:RecordData)=>isSavedLive(row)?0:isSavedDraft(row)?1:2;
/** One saved coin per item identity; prefer a live listing over superseded drafts.
 * Never mark an unverified external ID as live. Existing sold/archived item state takes precedence. */
export function projectSavedSellerCoins(items:RecordData[],listings:RecordData[],tenantId:string):CoinEntry[]{
 const groups=new Map<string,RecordData[]>();
 for(const listing of listings){
  const linked=record(listing.items);
  if(listing.tenant_id!==tenantId||listing.marketplace_id!=='ebay'||typeof listing.item_id!=='string'||linked.tenant_id!==tenantId||!(NUMISPATH_COIN_SPECIALISTS as readonly unknown[]).includes(linked.specialist_id))throw new Error('Saved listing scope mismatch.');
  const {items:_,...saved}=listing;
  const group=groups.get(listing.item_id)||[];group.push(saved);groups.set(listing.item_id,group);
 }
 return items.map(item=>{
  if(typeof item.id!=='string'||item.tenant_id!==tenantId||!(NUMISPATH_COIN_SPECIALISTS as readonly unknown[]).includes(item.specialist_id))throw new Error('Saved item scope mismatch.');
  const matched=groups.get(item.id)||[];
  matched.sort((a,b)=>listingRank(a)-listingRank(b)||String(b.updated_at||b.created_at||'').localeCompare(String(a.updated_at||a.created_at||''))||String(a.id).localeCompare(String(b.id)));
  const listing=matched[0]||{},attrs=record(item.attributes),state=savedState(item.status);
  const sold=isSavedSold(item)||!!item.sold_at||(coinQuantity(item)<=1&&matched.some(isSavedSold))||(attrs._ebay_status_source==='GetItem'&&attrs._ebay_listing_status==='sold'&&String(attrs._ebay_quantity_remaining)==='0');
  const tab=sold?'sold':['held','bundled','wholesaled','scrapped','disposed','archived'].includes(state)?'archived':isSavedLive(listing)?'live':Object.keys(listing).length&&isSavedDraft(listing)?'draft':'stock';
  return {id:item.id,tab,item,listing,sortAt:String(item.created_at||item.updated_at||'')};
 });
}
/** First paint needs just one page of items and their own saved listings. */
export async function readSavedSellerPage(scope:Scope,offset:number,limit=40):Promise<CoinEntry[]>{
 if(scope.collector||!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(limit)||limit<1||limit>100)throw new Error('Verified seller and bounded page required.');
 await verifyCollectionScope(scope);
 const sb=getBackend(),tenant=scope.tenantId,coinSpecialists=[...NUMISPATH_COIN_SPECIALISTS];
 const page=await sb.from('items').select('*').eq('tenant_id',tenant).in('specialist_id',coinSpecialists).order('created_at',{ascending:false}).order('id',{ascending:false}).range(offset,offset+limit-1).abortSignal(deadline());
 fail(page.error);if(!Array.isArray(page.data))throw new Error('Saved items readback unavailable.');
 const items=page.data.map(record),ids=items.map(row=>row.id as string);
 if(new Set(ids).size!==ids.length||items.some(row=>typeof row.id!=='string'||!row.id||row.tenant_id!==tenant||!coinSpecialists.includes(row.specialist_id as typeof coinSpecialists[number])))throw new Error('Saved item scope mismatch or duplicate.');
 const listings=ids.length?await directBrowsePages(scope,'Saved listings',(start,end)=>sb.from('listings').select(SELLER_LISTING_COLUMNS).eq('tenant_id',tenant).eq('marketplace_id','ebay').eq('items.tenant_id',tenant).in('items.specialist_id',coinSpecialists).in('item_id',ids).order('created_at',{ascending:false}).order('id',{ascending:true}).range(start,end).abortSignal(deadline())):[];
 if(listings.some(row=>!ids.includes(String(row.item_id))))throw new Error('Saved listing page scope mismatch.');
 const rows=projectSavedSellerCoins(items,listings,tenant);
 await verifyScope(scope);return rows;
}
async function readSellerCollection(scope:Scope):Promise<CoinEntry[]>{
 const sb=getBackend(),tenant=scope.tenantId,coinSpecialists=[...NUMISPATH_COIN_SPECIALISTS];
 // SWISHFlip Listings uses listings + items!inner and the same tenant/niche filters.
 // The separate item read retains saved coins without any listing, including private records.
 const [items,listings]=await Promise.all([
  directBrowsePages(scope,'Saved items',(start,end)=>sb.from('items').select('*').eq('tenant_id',tenant).in('specialist_id',coinSpecialists).order('created_at',{ascending:false}).order('id',{ascending:true}).range(start,end).abortSignal(deadline())),
  directBrowsePages(scope,'Saved listings',(start,end)=>sb.from('listings').select(SELLER_LISTING_COLUMNS).eq('tenant_id',tenant).eq('marketplace_id','ebay').eq('items.tenant_id',tenant).in('items.specialist_id',coinSpecialists).order('created_at',{ascending:false}).order('id',{ascending:true}).range(start,end).abortSignal(deadline()))
 ]);
 return projectSavedSellerCoins(items,listings,tenant);
}

export async function identifyCoin(scope:Scope, images:string[], weight?:number, diameter?:number, islamic=false, suppliedReference='',numistaImages:NumistaAnalysisFace[]=[],refinementNotes='',diameterSource?:'NPPS-1'){
 await verifyScope(scope);const specialistId=islamic&&!scope.collector?'islamic_silver':'coins';
 const match=/^(?:N\s*#?\s*)?([1-9]\d{0,8})$/i.exec(suppliedReference.trim())||/^https:\/\/(?:en\.)?numista\.com\/catalogue\/pieces([1-9]\d{0,8})\.html(?:[?#].*)?$/.exec(suppliedReference.trim());
 if(suppliedReference.trim()&&!match)throw new Error('Enter a valid Numista N# or catalogue URL.');
 const numista=match?Number(match[1]):null,ref=numista?'N#'+numista:'',url=numista?'https://en.numista.com/catalogue/pieces'+numista+'.html':'';
 const referenceFields=numista?{catalogueNumber:ref,numistaN:ref,numista_n:ref,numistaTypeId:numista,numistaReference:url,numistaUrl:url,customNotes:'Seller-supplied Numista '+ref+': '+url+'. Resolve exact catalogue record and compare both coin faces and measurements; this is not physical authentication.'}:{};
 if(images.length!==2||images.some(image=>image.length>ANALYSIS_IMAGE_LIMIT))throw new Error('Use two analysis photographs within the safe upload limit. Your originals are unchanged.');
 const requestBody={images,imageLabels:['obverse','reverse'],slots:['obverse','reverse'],captureMode:'item',...(specialistId==='coins'&&numistaImages.length===2?{numistaImages}:{}),existingImageUrls:[],tenantId:scope.tenantId,tenant_id:scope.tenantId,nicheId:'coins',specialistId,acquisitionContext:'NumisPath two-face coin identification. Establish region, ruler and denomination first; analyse each face independently, including visible legend, posture, objects and rotation. Compare catalogue matches and reject contradictions. Distinguish broad type from exact variety. Only where supported, include separate obverseAnalysis/reverseAnalysis (description, inscription, transcription, translation, symbols), historicalContext, shape, edge, mintmark, orientation, mintage and manufacturingMethod within attributes. Never invent references or fill unreadable legends. If reverse uncertain, leave it unconfirmed and explain alternatives. For Gordian III antoniniani, consider Apollo seated, Pax or Securitas only if evidence supports; do not assume any of them.',knownAttributes:{weight,weight_g:weight,diameter,diameter_mm:diameter,...(diameterSource==='NPPS-1'&&diameter?{_diameter_source:'NPPS-1',_precision_diameter_complete:'1'}:{}),...referenceFields,...(refinementNotes?{customNotes:[referenceFields.customNotes, 'Collector hypothesis, not established: '+refinementNotes.slice(0,600)].filter(Boolean).join(' ')}:{})},reference_url:url||undefined,weight,weight_g:weight,diameter,diameter_mm:diameter,specialist:islamic&&!scope.collector};
 if(new TextEncoder().encode(JSON.stringify(requestBody)).byteLength>6_000_000)throw new Error('Analysis photos exceed the safe upload limit. Your originals are unchanged.');
 const result=await getBackend().functions.invoke(islamic&&!scope.collector?'swish-islamic-identify':'swish-identify',{body:requestBody});
 await failService(result.error);await verifyScope(scope);
 const outer=record(result.data),inner=record(outer.result),body=Object.keys(inner).length?inner:outer;
 if(outer.error||outer.success===false||body.error||body.success===false||(!numista&&(outer.unable_to_identify===true||body.unable_to_identify===true)))throw new Error(String(outer.error||body.error||'No reliable identification returned.'));
 const candidates=(Array.isArray(body.candidates)&&body.candidates.length?body.candidates:[body.identification||body]).map(record).filter(c=>typeof (c.title||c.canonicalTitle||c.denomination)==='string');
 if(numista){const v=record(outer.numistaVerification||body.numistaVerification||record(body.identification).numistaVerification);const exact=String(v.typeId||v.numistaN||v.numistaId).replace(/^N#/i,'')===String(numista)&&Array.isArray(v.matchFactors)&&v.matchFactors.some(x=>typeof x==='string'&&x.includes('Exact user-supplied catalogue reference '+ref+' retrieved directly from Numista API'));if(exact&&verifiedCatalogue(v))return {candidates:[normalizeCoinCandidate({...record(body.identification),title:v.title,numistaVerification:v},outer)],raw:outer,specialistId};const title=exact&&typeof v.title==='string'?v.title:'Seller-supplied Numista reference '+ref+' — catalogue not verified';return {candidates:[{title,reference:ref,numista_type_id:numista,numista_url:url,_numista_reference_source:'seller_reference',confidence:0.2,...(exact?{denomination:v.denomination,country:v.country,metal:v.composition}:{}),warnings:['Compare the original photographs and measurements with the exact catalogue record; a reference is not physical authentication.']}],raw:outer,specialistId};}
 if(!candidates.length)throw new Error('No identifiable candidate returned. Retake the photographs or review manually.');
 return {candidates:candidates.map(c=>normalizeCoinCandidate(c,outer)), raw:outer, specialistId};
}
export async function valueCoin(scope:Scope,candidate:RecordData,specialistId:string){
 await verifyScope(scope);
 const result=await getBackend().functions.invoke('swish-market-value',{body:{tenantId:scope.tenantId,nicheId:'coins',title:String(candidate.title||candidate.canonicalTitle||candidate.denomination),specialistId,attributes:Object.fromEntries(Object.entries(candidate).filter(([key])=>!key.startsWith('_')&&key!=='source_scan')),identificationConfidence:candidate.confidence,applyToItem:false}});
 await failService(result.error);await verifyScope(scope);const data=record(result.data);if(data.error||data.success===false||data.data_unavailable===true)throw new Error(String(data.error||'Market data unavailable.'));return profileValuation({...data,_numispath_valued_at:new Date().toISOString()})!;
}
export async function saveCoin(scope:Scope,id:string,candidate:RecordData,raw:RecordData,specialistId:string,files:Blob[],weight?:number,diameter?:number,valuation?:RecordData,onArchiveWarning?:(message:string)=>void){
 const sb=getBackend();await verifyScope(scope);
 candidate=normalizeCoinCandidate(candidate,raw);valuation=profileValuation(valuation);
 if(!specialists.includes(specialistId)||files.length!==2)throw new Error('Invalid coin evidence.');
 if(scope.collector)return saveCollectorCoin(scope,id,candidate,raw,files,weight,diameter,valuation,onArchiveWarning);
 const existing=await sb.from('items').select('id').eq('tenant_id',scope.tenantId).eq('id',id).maybeSingle();fail(existing.error);
 if(!existing.data){
  const confidence=typeof candidate.confidence==='number'&&candidate.confidence>=0&&candidate.confidence<=1?candidate.confidence:0;
  const inserted=await sb.from('items').insert({id,tenant_id:scope.tenantId,canonical_title:String(candidate.title||candidate.canonicalTitle||candidate.denomination),description:String(candidate.description||''),specialist_id:specialistId,status:confidence>=0.5?'identified':'review_required',disposition_decision:'pending',condition:'Used',identification_confidence:confidence,identification_source:'detected',media:[],tags:['numispath'],acquired_cost:0,weight_grams:weight??null,dimensions_mm:diameter?{diameter}:{},material:String(candidate.metal||candidate.alloy||''),country_of_origin:String(candidate.country||''),denomination:String(candidate.denomination||''),catalogue_number:String(candidate.reference||''),attributes:{...candidate,_numispath_profile:{version:1,valuation:valuation??null},source_scan:{confirmed_candidate:candidate,all_candidates:raw,confirmed_at:new Date().toISOString()}},warnings:confidence<0.5?['Identification confidence is low; manual review required.']:[]}).select('id').single();fail(inserted.error);
 }
 const urls=await Promise.all(files.map(async(file,i)=>{await verifyScope(scope);const ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';const path=id+'/'+(i+1)+'_'+(i===0?'obverse':'reverse')+'.'+ext;
  const uploaded=await sb.storage.from('item-images').upload(path,file,{upsert:true,contentType:file.type});fail(uploaded.error);return sb.storage.from('item-images').getPublicUrl(path).data.publicUrl;
 }));
 await verifyScope(scope);
 const updated=await sb.from('items').update({media:urls}).eq('tenant_id',scope.tenantId).eq('id',id).select('id').single();fail(updated.error);return id;
}

/** Link locally generated presentations to the existing original pair;
 * never replace media, attribution, eBay selections or tenant ownership. */
export async function saveHooverStudio(scope:Scope,id:string,slots:readonly {index:number;photo:Extract<import('@/types/localCoinPhoto').LocalCoinAttempt,{status:'ready'}>;original:Blob}[]){
 const sb=getBackend();await verifyScope(scope);
 const fresh=await sb.from('items').select('id,media').eq('tenant_id',scope.tenantId).eq('id',id).maybeSingle();fail(fresh.error);
 const media=fresh.data?.media;if(!Array.isArray(media)||media.length!==2)throw new Error('Saved original pair unavailable.');
 const mapped=slots.map(({index,photo,original})=>{const originalUri=media[index];if((index!==0&&index!==1)||typeof originalUri!=='string')throw new Error('Original photo association unavailable.');return {originalUri,photo,original};});
 const {persistLocalHoover}=await import('@/lib/localHooverPersistence');
 await persistLocalHoover(sb,scope.tenantId,id,mapped,()=>verifyScope(scope),!!scope.collector);
}


/** Collector-only save contract. Original bytes and stable capture identity are preserved. */
async function saveCollectorCoin(scope:Scope,id:string,candidate:RecordData,raw:RecordData,files:Blob[],weight?:number,diameter?:number,valuation?:RecordData,onArchiveWarning?:(message:string)=>void){
 const sb=getBackend();const read=()=>sb.from('items').select('*').eq('tenant_id',scope.tenantId).eq('id',id).maybeSingle();
 for(const file of files){if(!['image/jpeg','image/png','image/webp'].includes(file.type)||!file.size||file.size>5*1024*1024)throw new Error('Use JPEG, PNG or WebP originals under 5 MB per face.');}
 const hashes=await Promise.all(files.map(collectorHash));
 let current=await read();fail(current.error);
 if(!current.data){
  const confidence=typeof candidate.confidence==='number'&&candidate.confidence>=0&&candidate.confidence<=1?candidate.confidence:0;
  const attributes=Object.fromEntries(Object.entries(candidate).filter(([key])=>key!=='_sale_content'));
  const v=Object.keys(record(valuation?.valuation)).length?record(valuation?.valuation):record(valuation),low=v.valuationLow??v.low,mid=v.valuationMid??v.mid,high=v.valuationHigh??v.high;
  const currency=typeof v.currency==='string'?v.currency:typeof valuation?.currency==='string'?valuation.currency:undefined;
  const supported=typeof low==='number'&&typeof mid==='number'&&typeof high==='number'&&Number.isFinite(low)&&Number.isFinite(mid)&&Number.isFinite(high)&&low>=0&&low<=mid&&mid<=high&&!!currency&&/^[A-Z]{3}$/.test(currency)&&valuation?.success!==false&&v.data_unavailable!==true&&v.primaryEvidenceSource!=='none'&&v.valuationConfidence!=='insufficient_data';
  const insert=await sb.from('items').insert({id,tenant_id:scope.tenantId,canonical_title:String(candidate.title||candidate.canonicalTitle||candidate.denomination||'Unattributed coin'),description:String(candidate.description||''),specialist_id:'coins',quantity:1,status:confidence>=0.5?'identified':'review_required',disposition_decision:'hold',identification_confidence:confidence,identification_source:'detected',weight_grams:weight??null,dimensions_mm:diameter?{diameter}:{},material:String(candidate.metal||candidate.alloy||''),country_of_origin:String(candidate.country||''),denomination:String(candidate.denomination||''),catalogue_number:String(candidate.reference||''),...(supported?{valuation_low:low,valuation_mid:mid,valuation_high:high}:{}),media:[],attributes:{...attributes,_numispath_profile:{version:1,valuation:valuation??null},...(supported&&currency?{valuation_currency:currency}:{}),_capture_session_id:id,_numis_collection:{private:true,original_hashes:hashes,collection_copies:files.map(isCollectionPhotoCopy),archive_status:'pending'},source_scan:{confirmed_candidate:candidate,all_candidates:raw,confirmed_at:new Date().toISOString()}}}).select('id').single();
  // A timeout or existing ID must reconcile with the same capture, never create another row.
  if(insert.error&&insert.error.code!=='23505')fail(insert.error);
  current=await read();fail(current.error);
 }
 if(!current.data||record(current.data.attributes)._capture_session_id!==id||JSON.stringify(record(record(current.data.attributes)._numis_collection).original_hashes)!==JSON.stringify(hashes))throw new Error('Saved coin could not be reconciled with this capture.');
 // The public original pair is the collection's display evidence. Link it before
 // attempting the separate private archive so an archive failure cannot hide both faces.
 await linkCollectorOriginals(scope,id,files,hashes);
 try{await archiveCollectorOriginals(scope,id,files,hashes);}catch(error){
  // A duplicate private backup is not the primary photo evidence. Both public
  // originals have already been verified and linked; never pretend the backup succeeded.
  await collectorPhotoRow(scope,id,hashes);
  console.warn('NumisPath private archive pending',error instanceof Error&&/42501|row-level security/i.test(error.message)?'RLS_DENIED':'ARCHIVE_WRITE_FAILED');
  onArchiveWarning?.('Both photographs saved. Private backup pending.');
 }
 return id;
}

const collectorHash=async(file:Blob)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');
const collectorFilename=(file:Blob,hash:string,i:number)=>(i===0?'obverse':'reverse')+'_'+hash+'.'+(file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg');
const captureHashes=(item:RecordData)=>record(record(item.attributes)._numis_collection).original_hashes;
async function collectorPhotoRow(scope:Scope,id:string,hashes:string[]){
 await verifyScope(scope);
 const row=await getBackend().from('items').select('*').eq('tenant_id',scope.tenantId).eq('id',id).maybeSingle();
 fail(row.error);
 if(!scope.collector||!row.data?.updated_at||record(row.data.attributes)._capture_session_id!==id||JSON.stringify(captureHashes(row.data))!==JSON.stringify(hashes))throw new Error('Saved coin could not be reconciled with this capture.');
 return row.data;
}
async function verifyCollectorFile(file:Blob,hash:string){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||!file.size||file.size>5*1024*1024||await collectorHash(file)!==hash)throw new Error('Original photo byte verification failed.');
}
async function linkCollectorOriginals(scope:Scope,id:string,files:Blob[],hashes:string[]){
 const sb=getBackend(),storage=sb.storage.from('item-images');
 const before=await collectorPhotoRow(scope,id,hashes);
 const urls=await Promise.all(files.map(async(file,i)=>{
  const path=id+'/originals/'+collectorFilename(file,hashes[i],i);
  await verifyCollectorFile(file,hashes[i]);await verifyScope(scope);
  const url=storage.getPublicUrl(path).data.publicUrl;
  if(!Array.isArray(before.media)||!before.media.includes(url)){
   const uploaded=await storage.upload(path,file,{contentType:file.type,upsert:false});
   if(uploaded.error&&!/already exists|duplicate/i.test(uploaded.error.message))throw new Error('Display photo upload failed: '+uploaded.error.message);
  }
  // Read from the same public URL used by the cabinet rather than requiring
  // a separate authenticated storage SELECT policy on public objects.
  const response=await fetch(url,{cache:'no-store'});
  if(!response.ok||await collectorHash(await response.blob())!==hashes[i])throw new Error('Display photo readback failed.');
  return url;
 }));
 const row=await collectorPhotoRow(scope,id,hashes);
 if(JSON.stringify(row.media)!==JSON.stringify(urls)){
  if(!Array.isArray(row.media)||row.media.some((url:unknown)=>!urls.includes(String(url))))throw new Error('Existing photo association changed; no photos overwritten.');
  const linked=await sb.from('items').update({media:urls}).eq('tenant_id',scope.tenantId).eq('id',id).eq('updated_at',row.updated_at).select('id').maybeSingle();fail(linked.error);
  if(!linked.data)throw new Error('Coin changed before photo association. Retry the same capture.');
 }
 const final=await collectorPhotoRow(scope,id,hashes);
 if(JSON.stringify(final.media)!==JSON.stringify(urls))throw new Error('Coin photos could not be verified. Retry the same capture.');
}
async function archiveCollectorOriginals(scope:Scope,id:string,files:Blob[],hashes:string[]){
 const sb=getBackend(),storage=sb.storage.from('item-originals');
 const archives=await Promise.all(files.map(async(file,i)=>{
  const slot=i===0?'obverse':'reverse',path=id+'/'+collectorFilename(file,hashes[i],i);
  await verifyScope(scope);
  const upload=await storage.upload(path,file,{contentType:file.type,upsert:false});
  if(upload.error&&!/already exists|duplicate/i.test(upload.error.message))throw new Error('Photos linked; private archive upload failed: '+upload.error.message);
  const existing=await storage.download(path);
  if(existing.error||!existing.data||await collectorHash(existing.data)!==hashes[i])throw new Error('Photos linked; private archive readback failed.');
  return {slotId:slot,path,hash:hashes[i],contentType:file.type,bytes:file.size};
 }));
 const row=await collectorPhotoRow(scope,id,hashes);
 const linked=await sb.from('items').update({attributes:{...record(row.attributes),_original_archives:archives,_numis_collection:{...record(record(row.attributes)._numis_collection),archive_status:'verified'}}}).eq('tenant_id',scope.tenantId).eq('id',id).eq('updated_at',row.updated_at).select('id').maybeSingle();fail(linked.error);
 if(!linked.data)throw new Error('Photos linked; private archive association changed. Retry the same capture.');
 const final=await collectorPhotoRow(scope,id,hashes);
 const stored=record(final.attributes)._original_archives;
 if(!Array.isArray(stored)||stored.length!==archives.length||archives.some((archive,i)=>Object.entries(archive).some(([key,value])=>record(stored[i])[key]!==value)))throw new Error('Photos linked; private archive association could not be verified.');
}

/** Repair only the same captured bytes, never a catalogue image or another coin. */
export async function recoverCollectorPhotos(scope:Scope,id:string,supplied:File[]=[]){
 const entry=await readCollectorDetail(scope,id);
 const hashes=entry&&captureHashes(entry.item);
 if(!Array.isArray(hashes)||hashes.length!==2||hashes.some(hash=>typeof hash!=='string'||!/^[a-f0-9]{64}$/.test(hash)))throw new Error('No original capture hashes are available for this record.');
 await collectorPhotoRow(scope,id,hashes);
 const sb=getBackend(),files:Blob[]=[];
 for(let i=0;i<2;i++){
  let found:Blob|undefined;
  for(const file of supplied){if(['image/jpeg','image/png','image/webp'].includes(file.type)&&file.size>0&&file.size<=5*1024*1024&&await collectorHash(file)===hashes[i]){found=file;break;}}
  if(found){files.push(found);continue;}
  for(const [ext,mime] of [['jpg','image/jpeg'],['png','image/png'],['webp','image/webp']]){
   const name=(i===0?'obverse':'reverse')+'_'+hashes[i]+'.'+ext;
   const publicUrl=sb.storage.from('item-images').getPublicUrl(id+'/originals/'+name).data.publicUrl;
   await verifyScope(scope);
   const response=await fetch(publicUrl,{cache:'no-store'}).catch(()=>null);
   if(response?.ok){const blob=new Blob([await response.blob()],{type:mime});if(await collectorHash(blob)===hashes[i]){found=blob;break;}}
   const archived=await sb.storage.from('item-originals').download(id+'/'+name);
   if(archived.data){const blob=new Blob([archived.data],{type:mime});if(await collectorHash(blob)===hashes[i]){found=blob;break;}}
  }
  if(!found)throw new Error('The '+(i===0?'obverse':'reverse')+' original could not be recovered from storage. Keep this coin record; the missing photograph must be supplied again.');
  files.push(found);
 }
 await linkCollectorOriginals(scope,id,files,hashes);
}

/** Cabinet projection excludes original scan responses, archives and private backup hashes. */
const CABINET_COLUMNS='id,tenant_id,specialist_id,canonical_title,created_at,updated_at,status,quantity,material,country_of_origin,denomination,catalogue_number,valuation_low,valuation_mid,valuation_high,acquired_cost,media,valuation_currency:attributes->>valuation_currency,profile_valuation:attributes->_numispath_profile->valuation,corrections:attributes->_numispath_profile->corrections->fields,refined_candidate:attributes->_numispath_profile->refinement->candidate,candidate:attributes->source_scan->confirmed_candidate,hoover:attributes->_numispath_pixel_hoover,smart:attributes->_smart_studio_images,transfer:attributes->_numispath_transfer,photo_choices:attributes->_numispath_photo_choices,legacy_valuation:attributes->valuation,recommendation:attributes->recommendation';
// Summary projection omits comparables, raw identification and all photographs.
const SUMMARY_COLUMNS='id,quantity,valuation_low,valuation_mid,valuation_high,currency:attributes->>valuation_currency,corrections:attributes->_numispath_profile->corrections->fields,profile_low:attributes->_numispath_profile->valuation->valuationLow,profile_mid:attributes->_numispath_profile->valuation->valuationMid,profile_high:attributes->_numispath_profile->valuation->valuationHigh,profile_currency:attributes->_numispath_profile->valuation->currency,profile_success:attributes->_numispath_profile->valuation->success,profile_unavailable:attributes->_numispath_profile->valuation->data_unavailable,profile_nested:attributes->_numispath_profile->valuation->valuation,profile_factors:attributes->_numispath_profile->valuation->recommendation->keyFactors,legacy_valuation:attributes->valuation->valuation,legacy_low:attributes->valuation->valuationLow,legacy_mid:attributes->valuation->valuationMid,legacy_high:attributes->valuation->valuationHigh,legacy_currency:attributes->valuation->currency,legacy_success:attributes->valuation->success,legacy_unavailable:attributes->valuation->data_unavailable,legacy_factors:attributes->valuation->recommendation->keyFactors,factors:attributes->recommendation->keyFactors';
function summaryAttributes(row:RecordData):RecordData {
 const valuation=(prefix:string,nested:unknown)=>({valuationLow:row[prefix+'_low'],valuationMid:row[prefix+'_mid'],valuationHigh:row[prefix+'_high'],currency:row[prefix+'_currency'],success:row[prefix+'_success'],data_unavailable:row[prefix+'_unavailable'],recommendation:{keyFactors:row[prefix+'_factors']},...(Object.keys(record(nested)).length?{valuation:nested}:{})});
 const profilePresent=['profile_low','profile_mid','profile_high','profile_currency','profile_success','profile_unavailable','profile_nested'].some(key=>row[key]!=null);
 return {valuation_currency:row.currency,valuation:valuation('legacy',row.legacy_valuation),recommendation:{keyFactors:row.factors},_numispath_profile:{valuation:profilePresent?valuation('profile',row.profile_nested):null,corrections:{fields:row.corrections}}};
}
function cabinetAttributes(row:RecordData):RecordData {
 return {valuation_currency:row.valuation_currency??row.currency,valuation:row.legacy_valuation,recommendation:row.recommendation,_numispath_profile:{valuation:row.profile_valuation,corrections:{fields:row.corrections},refinement:{candidate:row.refined_candidate}},source_scan:{confirmed_candidate:row.candidate},_numispath_pixel_hoover:row.hoover,_smart_studio_images:row.smart,_numispath_transfer:row.transfer,_numispath_photo_choices:row.photo_choices};
}
/** Bounded collector reads; private collector path stays independent of seller listing reads. */
export async function readCollectorPage(scope:Scope,offset:number,limit=40):Promise<CoinEntry[]> {
 if(!scope.collector||!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(limit)||limit<1||limit>100)throw new Error('Verified collector and bounded page required.');
 await verifyCollectionScope(scope);
 const page=await getBackend().from('items').select(CABINET_COLUMNS).eq('tenant_id',scope.tenantId).in('specialist_id',[...NUMISPATH_COIN_SPECIALISTS]).order('created_at',{ascending:false}).order('id',{ascending:false}).range(offset,offset+limit-1).abortSignal(deadline());
 fail(page.error);
 const rows:CoinEntry[]=(page.data||[]).map(projected=>{const item=record(projected);if(item.tenant_id!==scope.tenantId||typeof item.id!=='string'||!(NUMISPATH_COIN_SPECIALISTS as readonly unknown[]).includes(item.specialist_id))throw new Error('Coin collection scope mismatch.');return {id:item.id,tab:'stock',item:{...item,attributes:cabinetAttributes(item)},listing:{},sortAt:String(item.created_at||'')};});
 await verifyScope(scope);return rows;
}
export async function readCollectorDetail(scope:Scope,id:string):Promise<CoinEntry|null>{
 if(!id)throw new Error('Verified coin required.');
 await verifyScope(scope);
 const row=await getBackend().from('items').select('*').eq('tenant_id',scope.tenantId).eq('id',id).in('specialist_id',[...NUMISPATH_COIN_SPECIALISTS]).abortSignal(deadline()).maybeSingle();
 fail(row.error);await verifyScope(scope);
 if(!row.data)return null;
 if(row.data.tenant_id!==scope.tenantId||row.data.id!==id)throw new Error('Coin collection scope mismatch.');
 return {id,tab:'stock',item:row.data,listing:{},sortAt:String(row.data.created_at||'')};
}
/** The free collector owns a private collection, not a live marketplace inventory.
 * No listing is ended, no storage objects are removed, and database RLS remains authoritative. */
export async function deleteCollectorCoin(scope:Scope,id:string):Promise<void>{
 if(!scope.collector||scope.collector.ebaySelling)throw new Error('Delete is available only for private collector records without selling access.');
 await verifyScope(scope);
 const sb=getBackend(),entry=await readCollectorDetail(scope,id);
 if(!entry)throw new Error('Coin no longer exists in your collection.');
 const row=entry.item;
 if(!['identified','review_required'].includes(String(row.status))||typeof row.updated_at!=='string')throw new Error('This coin may be connected to inventory or a listing. Delete it through the existing SWISH inventory controls.');
 await verifyScope(scope);
 const result=await sb.from('items').delete().eq('tenant_id',scope.tenantId).eq('id',id).eq('updated_at',row.updated_at).eq('status',row.status).select('id').maybeSingle();
 fail(result.error);if(result.data?.id!==id)throw new Error('Deletion was not confirmed. Refresh the record and retry.');
 await verifyScope(scope);
 if(await readCollectorDetail(scope,id))throw new Error('Deletion readback failed.');
}

export async function readCollectorSummary(scope:Scope){
 await verifyCollectionScope(scope);
 const sb=getBackend();let count=0;const estimates:Record<string,number>={};
 // Totals never download originals or scan histories, and never block the recent-photo query.
 let recordCount:number|undefined;
 for(let offset=0;;){
  const page=await sb.from('items').select(SUMMARY_COLUMNS,{count:offset===0?'exact':undefined}).eq('tenant_id',scope.tenantId).in('specialist_id',[...NUMISPATH_COIN_SPECIALISTS]).order('id',{ascending:true}).range(offset,offset+999).abortSignal(deadline());
  fail(page.error);const rows=page.data||[];
  if(offset===0&&typeof page.count==='number')recordCount=page.count;
  for(const projected of rows){const row=record(projected),quantity=coinQuantity(row),estimate=recordedCoinEstimate({...row,attributes:summaryAttributes(row)});count+=quantity;if(estimate.value!==undefined){const currency=estimate.currency||'Currency unknown';estimates[currency]=(estimates[currency]||0)+estimate.value*quantity;}}
  offset+=rows.length;
  if(recordCount!==undefined&&offset>=recordCount)break;
  if(!rows.length){if(recordCount!==undefined&&offset<recordCount)throw new Error('Collection changed while totals were loading. Retry totals.');break;}
 }
 await verifyScope(scope);return {count,estimates,recent:[] as CoinEntry[]};
}
/** Compatibility entry point for callers that require both; UI uses independent queries. */
export async function readCollectorHome(scope:Scope){
 const [summary,recent]=await Promise.all([readCollectorSummary(scope),readCollectorPage(scope,0,2)]);
 return {...summary,recent};
}

/** Owner-scoped profile correction/refinement; preserve original scan, media and all other attributes. */
export async function updateCoinProfile(scope:Scope,id:string,patch:{onlyMissingCurrency?:boolean;corrections?:Corrections;refinement?:{candidate:RecordData;raw:RecordData;notes:string;measurements?:{weight:string;diameter:string}};valuation?:RecordData}){
 const entry=await readCollectorDetail(scope,id);if(!entry)throw new Error('Coin not found.');
 const row=entry.item,attrs=record(row.attributes),old=record(attrs._numispath_profile);
 if(patch.onlyMissingCurrency){const estimate=recordedCoinEstimate(row);if(estimate.value===undefined||estimate.currency)return false;}
 if(typeof row.updated_at!=='string')throw new Error('This coin cannot safely be edited here.');
 // Marketplace-linked records may receive local collection corrections only;
 // re-identification or market research must not overwrite shared listing valuations.
 if((!scope.collector||!['identified','review_required'].includes(String(row.status)))&&(patch.refinement||patch.valuation))throw new Error('Research changes are only available for private collector records.');
 let next:RecordData={...old,version:1};
 if(patch.corrections){
  const fields:Corrections={...record(record(old.corrections).fields)};
  for(const key of correctionFields){const v=patch.corrections[key];if(typeof v!=='string')continue;if(v.length>4000)throw new Error('Correction is too long.');if(v.trim())fields[key]=v.trim();else delete fields[key];}
  for(const key of ['weight','diameter','valuation'] as const){if(fields[key]&&(!Number.isFinite(Number(fields[key]))||Number(fields[key])<=0))throw new Error('Enter positive numeric measurements and valuation.');}
  if(fields.currency)fields.currency=fields.currency.toUpperCase();
  if(fields.valuation&&!fields.currency&&recordedCoinEstimate(row).currency)fields.currency=recordedCoinEstimate(row).currency;
  if((fields.valuation||fields.currency)&&!/^[A-Z]{3}$/.test(fields.currency||''))throw new Error('Enter a three-letter currency for your valuation.');
  next={...next,corrections:{fields,source:scope.collector?'collector':'swish-collection',at:new Date().toISOString()}};
 }
 let valueColumns:RecordData={},valueAttrs:RecordData={};
 if(patch.refinement){
  // A new attribution cannot inherit the old type's estimate. Keep the evidence for audit.
  next={...next,previousValuation:old.valuation??attrs.valuation??null,valuation:{data_unavailable:true},refinement:{...patch.refinement,source:'SWISH identification',at:new Date().toISOString()}};
  valueColumns={valuation_low:null,valuation_mid:null,valuation_high:null};valueAttrs={valuation_currency:null};
 }
 if(patch.valuation){
  valueColumns={valuation_low:null,valuation_mid:null,valuation_high:null};valueAttrs={valuation_currency:null};
  const full=profileValuation(patch.valuation)!,v=Object.keys(record(full.valuation)).length?record(full.valuation):full;
  const low=v.valuationLow??v.low,mid=v.valuationMid??v.mid,high=v.valuationHigh??v.high,currency=v.currency??full.currency;
  if(full.success!==false&&full.data_unavailable!==true&&typeof low==='number'&&typeof mid==='number'&&typeof high==='number'&&[low,mid,high].every(Number.isFinite)&&low>0&&low<=mid&&mid<=high&&typeof currency==='string'&&/^[A-Z]{3}$/.test(currency)&&v.data_unavailable!==true&&v.primaryEvidenceSource!=='none'&&v.valuationConfidence!=='insufficient_data'){valueColumns={valuation_low:low,valuation_mid:mid,valuation_high:high};valueAttrs={valuation_currency:currency};}
  next={...next,valuation:full};
 }
 const sb=getBackend();await verifyScope(scope);
 const result=await sb.from('items').update({...valueColumns,attributes:{...attrs,...valueAttrs,_numispath_profile:next}}).eq('id',id).eq('tenant_id',scope.tenantId).eq('updated_at',row.updated_at).in('specialist_id',[...NUMISPATH_COIN_SPECIALISTS]).select('id,attributes').maybeSingle();
 fail(result.error);if(result.data?.id!==id||JSON.stringify(record(result.data.attributes)._numispath_profile)!==JSON.stringify(next)) {
  // JSONB may reorder keys; read back and compare affected fields structurally instead.
  const check=await readCollectorDetail(scope,id);
  const canonical=(v:unknown):string=>JSON.stringify(v,(_k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.entries(x).sort(([a],[b])=>a.localeCompare(b))):x);
  if(!result.data||canonical(record(check?.item.attributes)._numispath_profile)!==canonical(next))throw new Error('Coin changed before edit was verified. Reload and retry.');
 }
 await verifyScope(scope);
}

/** Select the presentation of a saved face without changing original media,
 * the shared processing metadata, or any active marketplace photo. */
export async function setCoinPhotoPreference(scope:Scope,id:string,original:string,choice:'original'|'prepared'|'white'){
 if(!['original','prepared','white'].includes(choice))throw new Error('Unknown photo choice.');
 const entry=await readCollectorDetail(scope,id);
 if(!entry||!Array.isArray(entry.item.media)||!entry.item.media.includes(original)||typeof entry.item.updated_at!=='string')throw new Error('Saved photograph association unavailable.');
 const row=entry.item,attrs=record(row.attributes),choices={...record(attrs._numispath_photo_choices),[original]:choice};
 await verifyScope(scope);
 const result=await getBackend().from('items').update({attributes:{...attrs,_numispath_photo_choices:choices}}).eq('tenant_id',scope.tenantId).eq('id',id).eq('updated_at',row.updated_at).in('specialist_id',[...NUMISPATH_COIN_SPECIALISTS]).select('id,attributes').maybeSingle();
 fail(result.error);
 if(result.data?.id!==id||record(record(result.data.attributes)._numispath_photo_choices)[original]!==choice)throw new Error('Photo choice was not saved. Refresh the coin and retry.');
 await verifyScope(scope);
}

/** Link an explicitly selected human correction, after durable original upload. */
export async function attachCoinCorrection(scope:Scope,id:string,originalUri:string,correctionId:string){
 await verifyScope(scope);
 const {data,error}=await getBackend().functions.invoke('swish-edge-remove-background',{body:{route:'precision_attach',tenantId:scope.tenantId,nicheId:'coins',itemId:id,originalUri,correctionId,confirm:true},signal:AbortSignal.timeout(90000)});
 if(error||!data?.metadata?.transparentUri)throw await precisionError(error,'Could not link corrected photograph. Original kept.');
 await verifyScope(scope);return data.metadata as {transparentUri:string;enhancedUri:string};
}
export async function attachCaptureCorrections(scope:Scope,id:string,corrections:readonly (string|undefined)[]){
 if(!corrections.some(Boolean))return;
 await verifyScope(scope);const r=await getBackend().from('items').select('media').eq('tenant_id',scope.tenantId).eq('id',id).single();
 if(r.error||!Array.isArray(r.data?.media))throw new Error('Saved originals unavailable');
 const media=r.data.media;for(let i=0;i<corrections.length;i++){const correctionId=corrections[i];if(correctionId){if(typeof media[i]!=='string')throw new Error('Saved original missing');await attachCoinCorrection(scope,id,media[i],correctionId);}}
}
