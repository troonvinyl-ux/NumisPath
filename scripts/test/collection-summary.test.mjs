import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
const compile=s=>ts.transpileModule(s,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const data=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const presentation=data(compile(read('src/lib/coinResultPresentation.ts')));
const profile=data(compile(read('src/lib/coinProfile.ts')).replace("'./coinResultPresentation'",JSON.stringify(presentation)));
const valuation=data(compile(read('src/lib/collectionValuation.ts')).replace("'@/lib/coinProfile'",JSON.stringify(profile)));
const source=read('src/lib/sharedCoins.ts').replace("'@/lib/precisionError'",JSON.stringify(data(compile(read('src/lib/precisionError.ts'))))).replace(/^import .* from ['"]@\/lib\/collectorAccess['"];$/m,'const collectorMembership=()=>null;')
 .replace(/^import .* from ['"]@\/lib\/backend['"];$/m,'const getBackend=()=>globalThis.__summaryBackend;')
 .replace(/^import .* from ['"]@\/lib\/photography['"];$/m,'const ANALYSIS_IMAGE_LIMIT=800000,isCollectionPhotoCopy=()=>false;')
 .replace(/^import .* from ['"]@\/lib\/nativeSwishInventory['"];$/m,'const nativeSwishClient=()=>null,NATIVE_COIN_SPECIALISTS=["coins"];')
 .replace("'@/lib/coinProfile'",JSON.stringify(profile)).replace("'@/lib/collectionValuation'",JSON.stringify(valuation));
const {readCollectorSummary}=await import(data(compile(source)));
test('summary pagination follows actual returned row count even below a server cap',async t=>{
 const requested=[],rows=[
  {id:'a',quantity:2,valuation_mid:10,currency:'GBP'},
  {id:'b',quantity:1,valuation_mid:5,profile_mid:5,profile_currency:'EUR'},
  {id:'c',quantity:1,valuation_low:10,valuation_mid:20,valuation_high:30,factors:['Valuation: £10–£30']},
 ];
 const backend={auth:{getSession:async()=>({data:{session:{user:{id:'collector'}}},error:null})},rpc:()=>({abortSignal:async()=>({data:{tenant_id:'tenant',niche_id:'coins'},error:null})}),from:name=>{
  assert.equal(name,'items');let start;
  const query={select(columns){assert.doesNotMatch(columns,/source_scan|media|stats/);return query;},eq(){return query;},in(){return query;},order(){return query;},range(a,b){start=a;requested.push([a,b]);return query;},abortSignal:async()=>({data:rows.slice(start,start+2),count:start===0?3:null,error:null})};return query;
 }};
 globalThis.__summaryBackend=backend;t.after(()=>delete globalThis.__summaryBackend);
 const summary=await readCollectorSummary({userId:'collector',tenantId:'tenant',collector:{used:4,limit:250}});
 assert.deepEqual(requested,[[0,999],[2,1001]]);assert.equal(summary.count,4);assert.deepEqual(summary.estimates,{GBP:40,EUR:5});assert.deepEqual(summary.recent,[]);
});
test('currency correction form and navigation expose a recorded-evidence repair, not conversion',()=>{
 const form=read('src/components/forms/CoinCurrencyCorrection.tsx'),detail=read('src/pages/CoinDetail.tsx'),card=read('src/components/features/collection/CabinetCoin.tsx');
 assert.match(form,/zodResolver/);assert.match(form,/useForm/);assert.match(form,/does not convert/);assert.match(form,/role="alert"/);
 assert.match(detail,/corrections:\{currency\}/);assert.match(card,/\?edit=currency/);
});
