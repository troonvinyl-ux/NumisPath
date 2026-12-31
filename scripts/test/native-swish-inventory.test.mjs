import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';
const code=ts.transpileModule(fs.readFileSync(new URL('../../src/lib/nativeSwishInventory.ts',import.meta.url),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const compiled=fileURLToPath(new URL('../../.native-inventory-test-'+process.pid+'.mjs',import.meta.url));
fs.writeFileSync(compiled,code);
let native;try{native=await import(pathToFileURL(compiled).href);}finally{fs.unlinkSync(compiled);}
const {createNativeInventoryReader,NATIVE_COIN_SPECIALISTS}=native;
function fixture({total=201,denied=false,revision='a'.repeat(32)}={}){
 const rows=Array.from({length:201},(_,i)=>({item_id:'coin-'+i,tenant_id:'tenant',specialist_id:i===0?'coins_uk':'coins',inventory_tab:i===0?'live':'stock',item:{id:'coin-'+i,tenant_id:'tenant',canonical_title:'Coin '+i},listing:i===0?{id:'listing',item_id:'coin-0',tenant_id:'tenant'}:null}));
 const calls=[];let token='test-session';
 const client={auth:{getSession:async()=>({data:{session:{access_token:token}},error:null})},
 rpc(name,args){calls.push({name,args});return {abortSignal:async()=>denied?{data:null,error:{message:'Access denied'},status:403}:{data:{total,units:total,stock:total-1,draft:0,live:1,sold:0,archived:0,live_listings:1,revision},error:null}}},
 from(name){const q={name,filters:[],orderings:[]};calls.push(q);const chain={select(){return chain},eq(k,v){q.filters.push([k,v]);return chain},in(k,v){q.filters.push([k,v]);return chain},order(k,v){q.orderings.push([k,v]);return chain},range(a,b){q.range=[a,b];return chain},abortSignal:async()=>({data:rows.slice(q.range[0],q.range[1]+1),error:null})};return chain;}};
 return {client,calls,changeSession:()=>{token='new-session'}};
}
test('native counts, paging, coin specialists and live listing identities',async()=>{
 const f=fixture(),reader=createNativeInventoryReader(()=>f.client),r=await reader.loadInventoryView('tenant','coins');
 assert.equal(r.error,null);assert.equal(r.items.length,201);assert.equal(r.canonicalCounts.live,1);assert.equal(r.listings[0].item_id,'coin-0');
 const pages=f.calls.filter(c=>c.name==='swish_inventory_canonical_rows');assert.deepEqual(pages.map(c=>c.range),[[0,199],[200,399]]);
 assert.deepEqual(pages[0].filters,[['tenant_id','tenant'],['specialist_id',NATIVE_COIN_SPECIALISTS]]);
 const retained=await reader.loadInventoryView('tenant','coins');assert.equal(retained.items.length,201);assert.equal(f.calls.filter(c=>c.name==='swish_inventory_canonical_rows').length,2);
 f.changeSession();await reader.loadInventoryView('tenant','coins');assert.equal(f.calls.filter(c=>c.name==='swish_inventory_canonical_rows').length,4);
});
test('native reader rejects incomplete counts, denied access and unrelated niches',async()=>{
 const mismatch=fixture({total:202});assert.match((await createNativeInventoryReader(()=>mismatch.client).loadInventoryView('tenant','coins')).error,/Inventory changed/);
 const denied=fixture({denied:true});const reader=createNativeInventoryReader(()=>denied.client);assert.match((await reader.loadInventoryView('tenant','coins')).error,/Access denied/);assert.equal(denied.calls.filter(c=>c.name==='swish_inventory_canonical_rows').length,0);
 assert.match((await reader.loadInventoryView('tenant','clothing')).error,/registered niche/);
});

function accountFixture({owner=false,entitlements=['coins'],tenant=true,denied=false}={}){
 const calls=[];const session={access_token:'test-token',refresh_token:'test-refresh',user:{id:'user-a'}};
 const client={auth:{getSession:async()=>({data:{session},error:null})},from(name){calls.push(['from',name]);const q={select(){return q},order(){return q},limit(){return q},abortSignal:async()=>({data:tenant?[{id:'tenant-a',name:'Test',subscription_tier:'professional'}]:[],error:null})};return q;},functions:{invoke:async(name,opts)=>{calls.push(['function',name,opts.body,opts.headers.Authorization]);return {data:{subscribed:true,niche_entitlements:entitlements,is_platform_owner:owner},error:null};}},rpc(name,args){calls.push(['rpc',name,args]);return {abortSignal:async()=>({data:name==='swish_current_module'?{tenant_id:'tenant-a',niche_id:'coins'}:!denied,error:null})}}};return {client,calls};}
test('native account resolves RLS tenant and verifies subscriber before opening module',async()=>{const f=accountFixture(),r=createNativeInventoryReader(()=>f.client);const tenant=await r.resolvePrimaryTenant('user-a');assert.equal(tenant.id,'tenant-a');const grant=await r.openCoinWorkspace('user-a',tenant.id);assert.equal(grant.owner,false);assert.deepEqual(grant.nicheIds,['coins']);assert.deepEqual(f.calls.map(c=>c[1]),['tenants','swish-check-subscription','swish_open_module','swish_current_module']);assert.equal(f.calls[1][3],'Bearer test-token');});
test('owner grant is server supplied; denied membership never activates module',async()=>{const f=accountFixture({owner:true,entitlements:[]}),r=createNativeInventoryReader(()=>f.client);assert.equal((await r.openCoinWorkspace('user-a','tenant-a')).owner,true);const d=accountFixture({entitlements:['clothing']}),dr=createNativeInventoryReader(()=>d.client);await assert.rejects(dr.openCoinWorkspace('user-a','tenant-a'),/not entitled/);assert.equal(d.calls.some(c=>c[1]==='swish_open_module'),false);await assert.rejects(dr.resolvePrimaryTenant('different-user'),/sign-in session/);const n=accountFixture({tenant:false});await assert.rejects(createNativeInventoryReader(()=>n.client).resolvePrimaryTenant('user-a'),/No existing SWISH tenant/);});

test('overlapping collection hydration cannot occupy the account verification slot',async()=>{
 const f=accountFixture(),baseFrom=f.client.from.bind(f.client),pending=[],starts=[];
 const counts={total:1,units:1,stock:1,draft:0,live:0,sold:0,archived:0,live_listings:0};
 const baseRpc=f.client.rpc.bind(f.client);
 f.client.rpc=(name,args)=>name==='swish_inventory_tab_counts'?{abortSignal:async()=>({data:counts,error:null})}:baseRpc(name,args);
 f.client.from=name=>{
  if(name!=='swish_inventory_canonical_rows')return baseFrom(name);
  let tenant;
  const q={select(){return q},eq(k,v){if(k==='tenant_id')tenant=v;return q},in(){return q},order(){return q},range(){return q},abortSignal(){starts.push(tenant);return new Promise(resolve=>pending.push(()=>resolve({data:[{item_id:'coin-'+tenant,tenant_id:tenant,specialist_id:'coins',inventory_tab:'stock',item:{id:'coin-'+tenant,tenant_id:tenant,specialist_id:'coins'}}],error:null})));}};
  return q;
 };
 const reader=createNativeInventoryReader(()=>f.client);
 const first=reader.loadInventoryView('tenant-a','coins'),second=reader.loadInventoryView('tenant-b','coins');
 await new Promise(resolve=>setImmediate(resolve));
 try{
  assert.deepEqual(starts,['tenant-a']);
  const account=await reader.openCoinWorkspace('user-a','tenant-a');
  assert.deepEqual(account.nicheIds,['coins']);
  assert.deepEqual(starts,['tenant-a']);
 }finally{
  pending.shift()?.();
  await new Promise(resolve=>setImmediate(resolve));
  pending.shift()?.();
 }
 assert.equal((await first).error,null);assert.equal((await second).error,null);
 assert.deepEqual(starts,['tenant-a','tenant-b']);
});

test('collection browsing uses authoritative module RPC instead of billing and never invents ownership',async()=>{
 const f=accountFixture(),base=f.client.rpc.bind(f.client);
 f.client.functions.invoke=async()=>{throw new Error('Billing outage: must not be consulted for browsing');};
 f.client.rpc=(name,args)=>{
  if(name==='swish_is_platform_owner'){f.calls.push(['rpc',name,args]);return {abortSignal:async()=>({data:null,error:{message:'Role service unavailable',code:'503'}})};}
  return base(name,args);
 };
 const reader=createNativeInventoryReader(()=>f.client);
 const scope=await reader.openCoinBrowseWorkspace('user-a','tenant-a');
 assert.equal(scope.owner,false);assert.deepEqual(scope.nicheIds,['coins']);
 assert.deepEqual(f.calls.map(c=>c[1]),['swish_open_module','swish_current_module','swish_is_platform_owner']);
 const owner=accountFixture();const ownerBase=owner.client.rpc.bind(owner.client);
 owner.client.rpc=(name,args)=>name==='swish_is_platform_owner'?{abortSignal:async()=>({data:true,error:null})}:ownerBase(name,args);
 assert.equal((await createNativeInventoryReader(()=>owner.client).openCoinBrowseWorkspace('user-a','tenant-a')).owner,true);
});
test('collection browsing fails closed for denied activation, mismatched scope, or changed account',async()=>{
 const denied=accountFixture({denied:true});
 await assert.rejects(createNativeInventoryReader(()=>denied.client).openCoinBrowseWorkspace('user-a','tenant-a'),/module activation/);
 assert.deepEqual(denied.calls.map(c=>c[1]),['swish_open_module']);
 const mismatch=accountFixture(),base=mismatch.client.rpc.bind(mismatch.client);
 mismatch.client.rpc=(name,args)=>name==='swish_current_module'?{abortSignal:async()=>({data:{tenant_id:'other-tenant',niche_id:'coins'},error:null})}:base(name,args);
 await assert.rejects(createNativeInventoryReader(()=>mismatch.client).openCoinBrowseWorkspace('user-a','tenant-a'),/module readback/);
 await assert.rejects(createNativeInventoryReader(()=>mismatch.client).openCoinBrowseWorkspace('different-user','tenant-a'),/sign-in session/);
});
