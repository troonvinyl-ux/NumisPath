import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import { QueryClient } from '@tanstack/react-query';

const source=fs.readFileSync(new URL('../../src/lib/sharedCoins.ts',import.meta.url),'utf8');
const collectorCode=ts.transpileModule(fs.readFileSync(new URL('../../src/lib/collectorAccess.ts',import.meta.url),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const collectorUrl='data:text/javascript;base64,'+Buffer.from(collectorCode).toString('base64');
const code=ts.transpileModule(source.replace('@/lib/collectorAccess',collectorUrl).replace(/^import .* from ['"]@\/lib\/photography['"];$/m,'const ANALYSIS_IMAGE_LIMIT=800000;').replace(/^import .* from ['"]@\/lib\/backend['"];$/m,'const {getBackend}=globalThis.__inventoryFixture;').replace(/^import .* from ['"]@\/lib\/nativeSwishInventory['"];$/m,'const {nativeSwishClient,NATIVE_COIN_SPECIALISTS}=globalThis.__inventoryFixture;').replace(/^import .* from ['"]@\/lib\/coinProfile['"];$/m,'const {normalizeCoinCandidate,profileValuation,verifiedCatalogue,correctionFields}=globalThis.__inventoryFixture;').replace(/^import .* from ['"]@\/lib\/collectionValuation['"];$/m,'const coinQuantity=()=>1,recordedCoinEstimate=()=>({currency:""});'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;

test('React Query context is not treated as a user or tenant; real scope is still checked',async()=>{
 let userId='user-a',tenantId='tenant-a',resolved=0,reads=0;
 const backend={auth:{getSession:async()=>({data:{session:{user:{id:userId}}},error:null}),getUser:async()=>({data:{user:{id:userId,email_confirmed_at:'2026-12-17',user_metadata:{}}},error:null})},rpc:(name)=>({abortSignal:async()=>({data:name==='swish_numis_collector_account'?{status:'existing_account',collector:null,action:'use_existing_swish_membership'}:{tenant_id:tenantId,niche_id:'coins'},error:null})})};
 const service={resolvePrimaryTenant:async()=>{resolved++;return {id:tenantId}},openCoinWorkspace:async()=>({owner:true,nicheIds:['coins'],verifiedAt:Date.now()}),loadInventoryView:async()=>{reads++;return {canonicalCounts:{total:1},items:[{id:'coin-a',inventoryTab:'live',item:{id:'coin-a',tenant_id:tenantId,specialist_id:'coins'},sortAt:''}],error:null}}};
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
 const service={resolvePrimaryTenant:async()=>({id:tenantId}),openCoinWorkspace:async()=>{activationCount++;activeNiche='coins';activeTenant=tenantId;return {owner:true,nicheIds:['coins'],verifiedAt:Date.now()}},loadInventoryView:async()=>{reads++;return {canonicalCounts:{total:1},items:[{id:'coin-a',inventoryTab:'live',item:{id:'coin-a',tenant_id:tenantId,specialist_id:'coins'},sortAt:''}],error:null}}};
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
 const {collectionReadDiagnostic}=await import('data:text/javascript;base64,'+Buffer.from(ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText).toString('base64'));
 assert.match(collectionReadDiagnostic(new Error('Inventory counts: failed to fetch')),/Inventory counts could not be reached/);
 assert.match(collectionReadDiagnostic(new Error('Inventory reconciliation: Inventory changed during the read')),/did not reconcile/);
 assert.match(collectionReadDiagnostic(new Error('SWISH coin workspace changed. Retry workspace.')),/workspace verification failed/i);
 assert.doesNotMatch(collectionReadDiagnostic(new Error('<html>private token not for display</html>')),/private token|<html>/);
});
