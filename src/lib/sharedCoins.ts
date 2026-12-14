import { getBackend } from './backend';
export type RecordData = Record<string, unknown>;
export const record = (v: unknown): RecordData => v && typeof v === 'object' && !Array.isArray(v) ? v as RecordData : {};
export const specialists = ['coins','coins_uk','coins_world','coins_currency','numismatic','islamic_silver','banknotes','gold','silver','jewellery_precious_metals','ancient_artefacts'];
export type CoinEntry = {id:string; tab:string; item:RecordData; listing:RecordData; sortAt:string};
export type Scope = {userId:string; tenantId:string};
const fail = (error: unknown) => {if(error) throw new Error(String(record(error).message || error));};
export async function verifyScope(scope:Scope) {
 const sb=getBackend();
 const s=await sb.auth.getSession(); fail(s.error);
 if(s.data.session?.user.id!==scope.userId) throw new Error('Account changed. Sign in again.');
 const current=await sb.rpc('swish_current_module');fail(current.error);
 if(current.data?.tenant_id!==scope.tenantId || current.data?.niche_id!=='coins') throw new Error('SWISH coin workspace changed. Reopen NumisPath.');
}
export async function coinScope():Promise<Scope> {
 const sb=getBackend(); const s=await sb.auth.getSession();fail(s.error);
 const session=s.data.session;if(!session) throw new Error('Sign in with your existing SWISH account.');
 const user=await sb.auth.getUser();fail(user.error);
 if(user.data.user?.id!==session.user.id) throw new Error('Account changed.');
 const t=await sb.from('tenants').select('id').order('created_at',{ascending:true}).limit(1).maybeSingle();fail(t.error);
 if(!t.data?.id) throw new Error('No existing SWISH workspace was found.');
 const scope={userId:session.user.id,tenantId:String(t.data.id)};
 const sub=await sb.functions.invoke('swish-check-subscription',{body:{tenantId:scope.tenantId},headers:{Authorization:'Bearer '+session.access_token}});fail(sub.error);
 const p=record(sub.data);if(p.error || typeof p.subscribed!=='boolean') throw new Error(String(p.error || 'Membership verification incomplete.'));
 let owner=p.is_platform_owner===true;
 if(typeof p.is_platform_owner!=='boolean'){const role=await sb.rpc('swish_is_platform_owner');fail(role.error);owner=role.data===true;}
 if(!owner && (!p.subscribed || !Array.isArray(p.niche_entitlements) || !p.niche_entitlements.includes('coins'))) throw new Error('Your existing SWISH account does not have verified coin access.');
 const current=await sb.rpc('swish_current_module');fail(current.error);
 if(current.data?.tenant_id!==scope.tenantId || current.data?.niche_id!=='coins'){
  const opened=await sb.rpc('swish_open_module',{p_tenant_id:scope.tenantId,p_niche_id:'coins'});fail(opened.error);
  if(opened.data!==true)throw new Error('Coin workspace activation was not confirmed.');
 }
 await verifyScope(scope);return scope;
}
export async function readCoins():Promise<CoinEntry[]> {
 const sb=getBackend();const scope=await coinScope();
 const counts=async()=>{const result=await sb.rpc('swish_inventory_tab_counts',{p_tenant_id:scope.tenantId,p_niche_id:'coins'});fail(result.error);return record(result.data);};
 const before=await counts(), rows:CoinEntry[]=[],seen=new Set<string>();let finished=false;
 for(let offset=0;offset<50000;offset+=200){
  await verifyScope(scope);
  const result=await sb.from('swish_inventory_canonical_rows').select('*').eq('tenant_id',scope.tenantId).in('specialist_id',specialists).order('sort_at',{ascending:false}).order('item_id',{ascending:true}).range(offset,offset+199);fail(result.error);
  const page=result.data || [];
  for(const raw of page){const row=record(raw),item=record(row.item),listing=record(row.listing);const id=String(row.item_id||item.id||''),tab=String(row.inventory_tab);
   if(!id||seen.has(id)||!specialists.includes(String(row.specialist_id||item.specialist_id))||!['stock','draft','live','sold','archived'].includes(tab)||(item.id&&item.id!==id)||(item.tenant_id&&item.tenant_id!==scope.tenantId)||(listing.item_id&&listing.item_id!==id)||(listing.tenant_id&&listing.tenant_id!==scope.tenantId))throw new Error('Inventory projection inconsistent; refresh.');
   seen.add(id);rows.push({id,tab,item,listing,sortAt:String(row.sort_at||item.created_at||'')});
  }
  if(page.length<200){finished=true;break;}
 }
 if(!finished||before.total!==rows.length||['stock','draft','live','sold','archived'].some(tab=>before[tab]!==rows.filter(r=>r.tab===tab).length))throw new Error('Inventory totals did not reconcile; refresh.');
 const after=await counts();if(['total','stock','draft','live','sold','archived','revision'].some(k=>before[k]!==after[k]))throw new Error('Inventory changed during read; refresh.');
 await verifyScope(scope);return rows;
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
