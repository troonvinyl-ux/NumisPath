import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
const code=ts.transpileModule(fs.readFileSync(new URL('../../src/lib/nativeSwishInventory.ts',import.meta.url),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const {createNativeInventoryReader,NATIVE_COIN_SPECIALISTS}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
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
