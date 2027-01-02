import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import { QueryClient } from '@tanstack/react-query';

const source=fs.readFileSync(new URL('../../src/lib/sharedCoins.ts',import.meta.url),'utf8');
const collectorCode=ts.transpileModule(fs.readFileSync(new URL('../../src/lib/collectorAccess.ts',import.meta.url),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const collectorUrl='data:text/javascript;base64,'+Buffer.from(collectorCode).toString('base64');
const precisionCode=ts.transpileModule(fs.readFileSync(new URL('../../src/lib/precisionError.ts',import.meta.url),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const precisionUrl='data:text/javascript;base64,'+Buffer.from(precisionCode).toString('base64');
const code=ts.transpileModule(source.replace('@/lib/precisionError',precisionUrl).replace('@/lib/collectorAccess',collectorUrl).replace(/^import .* from ['"]@\/lib\/photography['"];$/m,'const ANALYSIS_IMAGE_LIMIT=800000;').replace(/^import .* from ['"]@\/lib\/backend['"];$/m,'const {getBackend}=globalThis.__inventoryFixture;').replace(/^import .* from ['"]@\/lib\/nativeSwishInventory['"];$/m,'const {nativeSwishClient,NATIVE_COIN_SPECIALISTS}=globalThis.__inventoryFixture;').replace(/^import .* from ['"]@\/lib\/coinProfile['"];$/m,'const {normalizeCoinCandidate,profileValuation,verifiedCatalogue,correctionFields}=globalThis.__inventoryFixture;').replace(/^import .* from ['"]@\/lib\/collectionValuation['"];$/m,'const coinQuantity=()=>1,recordedCoinEstimate=()=>({currency:""});'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;

function directTables(backend,getTenant,read,items,listings){
 backend.from=table=>{
  assert.ok(['items','listings'].includes(table),'Only direct items and listings reads are permitted');
  const filters=[],order=[],ranges=[];let projection='';
  const q={
   select(v){projection=v;return q;},eq(k,v){filters.push([k,v]);return q;},in(k,v){filters.push([k,v]);return q;},
   order(k,v){order.push([k,v]);return q;},range(a,b){ranges.push([a,b]);return q;},
   abortSignal:async()=>{
    const tenant=getTenant(),[start,end]=ranges[0];
    assert.ok(filters.some(([k,v])=>k==='tenant_id'&&v===tenant));
    assert.ok(order.some(([k])=>k==='id'));
    assert.ok(end-start<500);
    if(table==='items'){assert.ok(filters.some(([k,v])=>k==='specialist_id'&&v.includes('coins')));read();return {data:items(tenant).slice(start,end+1),error:null};}
    assert.match(projection,/items!inner\(tenant_id,specialist_id\)/);
    assert.ok(filters.some(([k,v])=>k==='marketplace_id'&&v==='ebay'));
    assert.ok(filters.some(([k,v])=>k==='items.tenant_id'&&v===tenant));
    assert.ok(filters.some(([k,v])=>k==='items.specialist_id'&&v.includes('coins')));
    const ids=filters.find(([k])=>k==='item_id')?.[1];
    return {data:listings(tenant).filter(row=>!ids||ids.includes(row.item_id)).slice(start,end+1),error:null};
   }
  };return q;
 };
}
const plainItems=t=>[{id:'coin-a',tenant_id:t,specialist_id:'coins',status:'identified'}];
const plainListings=t=>[{id:'listing-a',item_id:'coin-a',tenant_id:t,marketplace_id:'ebay',status:'active',external_listing_id:'123456789',items:{tenant_id:t,specialist_id:'coins'}}];

test('React Query context is not treated as a user or tenant; real scope is still checked',async()=>{
 let userId='user-a',tenantId='tenant-a',resolved=0,reads=0;
 const backend={auth:{getSession:async()=>({data:{session:{user:{id:userId}}},error:null}),getUser:async()=>({data:{user:{id:userId,email_confirmed_at:'2026-12-17',user_metadata:{}}},error:null})},rpc:(name)=>({abortSignal:async()=>({data:name==='swish_numis_collector_account'?{status:'existing_account',collector:null,action:'use_existing_swish_membership'}:{tenant_id:tenantId,niche_id:'coins'},error:null})})};
 const service={resolvePrimaryTenant:async()=>{resolved++;return {id:tenantId}},openCoinBrowseWorkspace:async()=>({owner:true,nicheIds:['coins'],verifiedAt:Date.now()}),loadInventoryView:async()=>{throw new Error('Canonical inventory must not be queried for collection browsing');}};
 directTables(backend,()=>tenantId,()=>reads++,plainItems,plainListings);
 globalThis.__inventoryFixture={getBackend:()=>backend,nativeSwishClient:()=>service,NATIVE_COIN_SPECIALISTS:['coins']};
 const {readCoins,readCoinsForScope}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
 const qc=new QueryClient({defaultOptions:{queries:{retry:false,gcTime:0}}});
 try{
  const direct=await qc.fetchQuery({queryKey:['legacy'],queryFn:readCoins});
  assert.equal(direct[0].id,'coin-a');assert.equal(resolved,1);assert.equal(reads,1);
  const scope={userId,tenantId};const explicit=await qc.fetchQuery({queryKey:['current',userId,tenantId],queryFn:()=>readCoinsForScope(scope)});
  assert.equal(explicit[0].id,'coin-a');assert.equal(resolved,1);assert.equal(reads,2);
  await assert.rejects(readCoinsForScope({queryKey:['shared-coins']}),/Verified SWISH account/);
  userId='replacement-user';await assert.rejects(readCoinsForScope(scope),/session changed/);assert.equal(reads,2);
  userId=scope.userId;tenantId='different-tenant';await assert.rejects(readCoinsForScope(scope),/workspace changed/);assert.equal(reads,2);
 }finally{qc.clear();delete globalThis.__inventoryFixture;}
});


test('collection read restores a stale workspace once without bypassing a denial or changing tenant',async()=>{
 let userId='user-a',tenantId='tenant-a',activeNiche='other',activeTenant=tenantId,activationCount=0,reads=0,accountError=null;
 const backend={auth:{getSession:async()=>({data:{session:{user:{id:userId}}},error:null}),getUser:async()=>({data:{user:{id:userId,email_confirmed_at:'2026-12-17',user_metadata:{}}},error:null})},rpc:(name)=>({abortSignal:async()=>({data:name==='swish_numis_collector_account'?{status:'existing_account',collector:null,action:'use_existing_swish_membership'}:{tenant_id:activeTenant,niche_id:activeNiche},error:name==='swish_current_module'?accountError:null})})};
 const service={resolvePrimaryTenant:async()=>({id:tenantId}),openCoinBrowseWorkspace:async()=>{activationCount++;activeNiche='coins';activeTenant=tenantId;return {owner:true,nicheIds:['coins'],verifiedAt:Date.now()}},loadInventoryView:async()=>{throw new Error('Canonical inventory must not be queried for collection browsing');}};
 directTables(backend,()=>tenantId,()=>reads++,plainItems,plainListings);
 globalThis.__inventoryFixture={getBackend:()=>backend,nativeSwishClient:()=>service,NATIVE_COIN_SPECIALISTS:['coins']};
 const {readCoinsForScope}=await import('data:text/javascript;base64,'+Buffer.from(code+'\n// isolated workspace recovery').toString('base64'));
 try{
  const scope={userId,tenantId};
  assert.equal((await readCoinsForScope(scope))[0].id,'coin-a');assert.equal(activationCount,1);assert.equal(reads,1);
  accountError={message:'Access denied'};await assert.rejects(readCoinsForScope(scope),/Access denied/);assert.equal(activationCount,1);assert.equal(reads,1);
  accountError=null;userId='replacement';await assert.rejects(readCoinsForScope(scope),/session changed/);assert.equal(activationCount,1);assert.equal(reads,1);
  userId=scope.userId;tenantId='other-tenant';activeTenant=tenantId;activeNiche='other';
  await assert.rejects(readCoinsForScope(scope),/workspace changed/);assert.equal(reads,1);assert.equal(activationCount,1);
 }finally{delete globalThis.__inventoryFixture;}
});
test('collection diagnostics retain useful categories without exposing raw backend content',async()=>{
 const source=fs.readFileSync(new URL('../../src/lib/collectionReadDiagnostic.ts',import.meta.url),'utf8');
 const {collectionReadDiagnostic,workspaceDiagnostic}=await import('data:text/javascript;base64,'+Buffer.from(ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText).toString('base64'));
 assert.match(collectionReadDiagnostic(new Error('Inventory counts: failed to fetch')),/Inventory counts could not be reached/);
 assert.match(collectionReadDiagnostic(new Error('Inventory reconciliation: Inventory changed during the read')),/did not reconcile/);
 assert.match(collectionReadDiagnostic(new Error('SWISH coin workspace changed. Retry workspace.')),/workspace verification failed/i);
 assert.doesNotMatch(collectionReadDiagnostic(new Error('<html>private token not for display</html>')),/private token|<html>/);
 assert.match(workspaceDiagnostic('Collector account: gateway timeout',true),/Collector membership did not respond in time/);
 assert.match(workspaceDiagnostic('Coins module activation: entitlement required',true),/Coins access was not authorised/);
 assert.match(workspaceDiagnostic('Account identity: <html>private token</html>',true),/Account identity could not be verified/);
 assert.doesNotMatch(workspaceDiagnostic('Account identity: <html>private token</html>',true),/private token|<html>/);
 assert.match(workspaceDiagnostic('',false),/Verify your email/);
});

test('seller browsing includes all 583 records and 521 listing observations using direct paginated tables',async()=>{
 const tenant='tenant-a',userId='user-a',requested=[];
 const backend={auth:{getSession:async()=>({data:{session:{user:{id:userId}}},error:null})},rpc:name=>{
  assert.equal(name,'swish_current_module');return {abortSignal:async()=>({data:{tenant_id:tenant,niche_id:'coins'},error:null})};
 }};
 const items=t=>Array.from({length:583},(_,i)=>({id:'coin-'+i,tenant_id:t,specialist_id:'coins',status:i===1?'sold':'identified',quantity:1,attributes:{grade:'VF'}}));
 const listings=t=>Array.from({length:521},(_,i)=>({id:'listing-'+i,item_id:'coin-'+i,tenant_id:t,marketplace_id:'ebay',status:i===1?'sold':'active',external_listing_id:String(123456789+i),items:{tenant_id:t,specialist_id:'coins'}}));
 directTables(backend,()=>tenant,()=>requested.push('items-page'),items,listings);
 globalThis.__inventoryFixture={getBackend:()=>backend,nativeSwishClient:()=>{throw new Error('Legacy canonical read is forbidden');},NATIVE_COIN_SPECIALISTS:['coins']};
 const {readCoinsForScope,projectSavedSellerCoins}=await import('data:text/javascript;base64,'+Buffer.from(code+'\n// direct seller collection regression').toString('base64'));
 try {
  const rows=await readCoinsForScope({userId,tenantId:tenant});
  assert.equal(rows.length,583);assert.equal(new Set(rows.map(r=>r.id)).size,583);assert.equal(requested.length,2);
  assert.equal(rows.filter(row=>row.tab==='live').length,520);assert.equal(rows[1].tab,'sold');
  assert.equal(rows[582].tab,'stock');assert.deepEqual(rows[582].listing,{});assert.equal(rows[582].item.attributes.grade,'VF');
  const examples=items(tenant).slice(0,3),observations=listings(tenant).slice(0,3);
  observations.push({...observations[0],id:'draft',status:'draft',external_listing_id:null,updated_at:'2099-01-01'});
  observations[2]={...observations[2],external_listing_id:'unverified'};
  const projected=projectSavedSellerCoins(examples,observations,tenant);
  assert.equal(projected[0].listing.id,'listing-0');assert.equal(projected[0].tab,'live');
  assert.equal(projected[1].tab,'sold');assert.notEqual(projected[2].tab,'live');
  assert.throws(()=>projectSavedSellerCoins(examples,[{...observations[0],tenant_id:'other'}],tenant),/scope mismatch/);
  assert.throws(()=>projectSavedSellerCoins(examples,[{...observations[0],items:{tenant_id:'other',specialist_id:'coins'}}],tenant),/scope mismatch/);
  assert.throws(()=>projectSavedSellerCoins([{...examples[0],tenant_id:'other'}],[],tenant),/scope mismatch/);
 }finally{delete globalThis.__inventoryFixture;}
});

test('established owner can recover a transient collector-service failure only after trusted role verification',async()=>{
 let owner=true,registered=false,accountError={code:'57014',message:'gateway timeout'},activations=0,roleReads=0;
 const backend={
  auth:{getSession:async()=>({data:{session:{user:{id:'user-a'}}},error:null}),getUser:async()=>({data:{user:{id:'user-a',email_confirmed_at:'2026-12-17',user_metadata:registered?{registration_source:'numispath'}:{}}},error:null})},
  rpc:name=>({abortSignal:async()=>{
   if(name==='swish_numis_collector_account')return {data:null,error:accountError};
   assert.equal(name,'swish_is_platform_owner');roleReads++;return {data:owner,error:null};
  }})
 };
 const service={resolvePrimaryTenant:async()=>({id:'tenant-a'}),openCoinBrowseWorkspace:async()=>{activations++;return {owner:true,nicheIds:['coins'],verifiedAt:Date.now()};}};
 globalThis.__inventoryFixture={getBackend:()=>backend,nativeSwishClient:()=>service,NATIVE_COIN_SPECIALISTS:['coins']};
 const {coinScope}=await import('data:text/javascript;base64,'+Buffer.from(code+'\n// owner recovery verification').toString('base64'));
 try{
  assert.equal((await coinScope()).tenantId,'tenant-a');assert.equal(roleReads,1);assert.equal(activations,1);
  owner=false;await assert.rejects(coinScope(),/Collector account/);assert.equal(roleReads,2);assert.equal(activations,1);
  owner=true;registered=true;await assert.rejects(coinScope(),/Collector account/);assert.equal(roleReads,2);assert.equal(activations,1);
  registered=false;accountError={code:'42501',message:'Access denied'};await assert.rejects(coinScope(),/Collector account/);assert.equal(roleReads,2);assert.equal(activations,1);
  accountError=null;await assert.rejects(coinScope(),/Collector account/);assert.equal(roleReads,2);assert.equal(activations,1);
 }finally{delete globalThis.__inventoryFixture;}
});

test('seller collection first paint reads 40 items and just their linked observations',async()=>{
 const tenant='tenant-a',userId='user-a',reads=[];
 const backend={auth:{getSession:async()=>({data:{session:{user:{id:userId}}},error:null})},rpc:name=>{assert.equal(name,'swish_current_module');return {abortSignal:async()=>({data:{tenant_id:tenant,niche_id:'coins'},error:null})};}};
 const items=t=>Array.from({length:583},(_,i)=>({id:'coin-'+i,tenant_id:t,specialist_id:'coins',status:'identified'}));
 const listings=t=>Array.from({length:521},(_,i)=>({id:'listing-'+i,item_id:'coin-'+i,tenant_id:t,marketplace_id:'ebay',status:'active',external_listing_id:String(123456789+i),items:{tenant_id:t,specialist_id:'coins'}}));
 directTables(backend,()=>tenant,()=>reads.push('page'),items,listings);
 globalThis.__inventoryFixture={getBackend:()=>backend,nativeSwishClient:()=>{throw new Error('Canonical inventory is not a browse dependency');},NATIVE_COIN_SPECIALISTS:['coins']};
 const {readSavedSellerPage}=await import('data:text/javascript;base64,'+Buffer.from(code+'\n// bounded page regression').toString('base64'));
 try{
  const first=await readSavedSellerPage({userId,tenantId:tenant},0);assert.equal(first.length,40);assert.equal(first[39].id,'coin-39');assert.equal(first[0].tab,'live');assert.equal(reads.length,1);
  const next=await readSavedSellerPage({userId,tenantId:tenant},520);assert.equal(next.length,40);assert.equal(next[0].tab,'live');assert.equal(next[1].tab,'stock');assert.equal(reads.length,2);
 }finally{delete globalThis.__inventoryFixture;}
});
