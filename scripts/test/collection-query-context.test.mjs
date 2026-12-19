import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import { QueryClient } from '@tanstack/react-query';

const source=fs.readFileSync(new URL('../../src/lib/sharedCoins.ts',import.meta.url),'utf8');
const collectorCode=ts.transpileModule(fs.readFileSync(new URL('../../src/lib/collectorAccess.ts',import.meta.url),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const collectorUrl='data:text/javascript;base64,'+Buffer.from(collectorCode).toString('base64');
const moduleUrl=s=>'data:text/javascript;base64,'+Buffer.from(ts.transpileModule(s,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText).toString('base64');
const profilePresentation=moduleUrl(fs.readFileSync(new URL('../../src/lib/coinResultPresentation.ts',import.meta.url),'utf8'));
const profileUrl=moduleUrl(fs.readFileSync(new URL('../../src/lib/coinProfile.ts',import.meta.url),'utf8').replace("'./coinResultPresentation'",JSON.stringify(profilePresentation)));
const code=ts.transpileModule(source.replace('@/lib/coinProfile',profileUrl).replace('@/lib/collectorAccess',collectorUrl).replace(/^import .* from ['"]@\/lib\/photography['"];$/m,'const ANALYSIS_IMAGE_LIMIT=800000;').replace(/^import .* from ['"]@\/lib\/backend['"];$/m,'const {getBackend}=globalThis.__inventoryFixture;').replace(/^import .* from ['"]@\/lib\/nativeSwishInventory['"];$/m,'const {nativeSwishClient,NATIVE_COIN_SPECIALISTS}=globalThis.__inventoryFixture;'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;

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

