import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {QueryClient} from '@tanstack/react-query';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
const compile=s=>ts.transpileModule(s,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const data=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const presentation=data(compile(read('src/lib/coinResultPresentation.ts')));
const profile=data(compile(read('src/lib/coinProfile.ts')).replace("'./coinResultPresentation'",JSON.stringify(presentation)));
const valuation=data(compile(read('src/lib/collectionValuation.ts')).replace("'@/lib/coinProfile'",JSON.stringify(profile)));
const {recordedCoinEstimate}=await import(valuation);
const {buildCoinProfile,savedCoinProfile}=await import(profile);
const {patchCollectionPages,updateCollectionCache}=await import(data(compile(read('src/lib/collectionCache.ts')).replace("'@/lib/collectionValuation'",JSON.stringify(valuation))));
const entry=(id,value=10,currency='GBP',quantity=1)=>({id,tab:'stock',sortAt:'2026-12-23',listing:{},item:{id,quantity,valuation_mid:value,attributes:{valuation_currency:currency}}});
const scope={userId:'collector-a',tenantId:'tenant-a',collector:{used:2,limit:250}};
const key=['shared-coins',scope.userId,scope.tenantId];
function fixture(t){const qc=new QueryClient({defaultOptions:{queries:{gcTime:0}}});t.after(()=>qc.clear());qc.setQueryData(['account-coin-workspace',scope.userId],scope);return qc;}
test('legacy GBP is recovered from matching labelled range only, never from locale',()=>{
 const item={valuation_low:10,valuation_mid:20,valuation_high:30,attributes:{recommendation:{keyFactors:['Valuation: £10–£30']}}};
 assert.deepEqual(recordedCoinEstimate(item),{value:20,currency:'GBP'});
 assert.deepEqual(recordedCoinEstimate({...item,attributes:{country:'United Kingdom'}}),{value:20,currency:''});
 assert.equal(recordedCoinEstimate({...item,valuation_low:12}).currency,'');
});
test('manual currency correction overrides conflicting research without converting amounts',()=>{
 const valuation={valuation:{valuationMid:20,currency:'USD'}};
 const item={attributes:{_numispath_profile:{valuation,corrections:{fields:{currency:'gbp'}}}}};
 assert.deepEqual(recordedCoinEstimate(item),{value:20,currency:'GBP'});
 const p=buildCoinProfile({title:'Coin'},undefined,valuation,undefined,undefined,{currency:'GBP'});
 assert.equal(p.market.display,'£20.00');assert.equal(p.market.mid,20);
});
test('unavailable or insufficient evidence is not made valid by assigning currency',()=>{
 for(const flag of [{success:false},{data_unavailable:true},{valuation:{valuationMid:20,currency:'GBP',primaryEvidenceSource:'none'}}]){
  const item={valuation_mid:20,attributes:{valuation_currency:'GBP',_numispath_profile:{valuation:flag}}};
  assert.equal(recordedCoinEstimate(item).value,undefined);
 }
});
test('an unrelated profile amount cannot inherit the old item range currency',()=>{
 const item={valuation_low:10,valuation_mid:20,valuation_high:30,attributes:{valuation_currency:'GBP',recommendation:{keyFactors:['Valuation: £10–£30']},_numispath_profile:{valuation:{valuation:{valuationMid:50}}}}};
 assert.deepEqual(recordedCoinEstimate(item),{value:50,currency:''});
});
test('manual amounts remain separate from recorded research',()=>{
 const item={valuation_mid:20,attributes:{_numispath_profile:{corrections:{fields:{valuation:'25.5',currency:'eur'}}}}};
 assert.deepEqual(recordedCoinEstimate(item),{value:25.5,currency:'EUR'});
 assert.equal(recordedCoinEstimate({...item,quantity:3}).value,25.5);
});
test('saved profile can display an explicitly recorded legacy currency on the same amount',()=>{
 const item={valuation_mid:20,attributes:{valuation_currency:'GBP',_numispath_profile:{valuation:{valuation:{valuationMid:20}}}}};
 const saved=savedCoinProfile(item);assert.equal(buildCoinProfile(saved.candidate,saved.raw,saved.valuation).market.display,'£20.00');
});
test('page patches retain has-more, adjust offsets and never add duplicate rows',()=>{
 const a=entry('a'),b=entry('b'),c=entry('c');
 const old={pages:[{rows:[a,b],nextOffset:2},{rows:[c],nextOffset:undefined}],pageParams:[0,2]};
 const added=patchCollectionPages(old,'new',null,entry('new'));
 assert.equal(added.pages[0].nextOffset,3);assert.deepEqual(added.pageParams,[0,3]);assert.equal(added.pages[1].nextOffset,undefined);
 const deleted=patchCollectionPages(added,'a',a,null);assert.deepEqual(deleted.pageParams,[0,2]);assert.equal(deleted.pages[0].nextOffset,2);
 const replaced=patchCollectionPages(deleted,'new',entry('new'),entry('new',15));assert.equal(replaced.pages.flatMap(p=>p.rows).filter(r=>r.id==='new').length,1);
 assert.equal(old.pages[0].rows.length,2);
});
test('confirmed add/edit/delete updates rows, count and currency groups without full reload',async t=>{
 const qc=fixture(t),a=entry('a'),b=entry('b');
 qc.setQueryData([...key,'pages'],{pages:[{rows:[a,b]}],pageParams:[0]});qc.setQueryData([...key,'summary'],{count:2,estimates:{GBP:20},recent:[a,b]});qc.setQueryData([...key,'recent'],[a,b]);
 const c=entry('c',5,'EUR',2);await updateCollectionCache(qc,scope,null,c);
 assert.equal(qc.getQueryData([...key,'summary']).count,4);assert.deepEqual(qc.getQueryData([...key,'summary']).estimates,{GBP:20,EUR:10});
 await updateCollectionCache(qc,scope,null,c);assert.equal(qc.getQueryData([...key,'summary']).count,4);
 const edited=entry('c',7,'GBP',2);await updateCollectionCache(qc,scope,c,edited);
 assert.deepEqual(qc.getQueryData([...key,'summary']).estimates,{GBP:34});
 await updateCollectionCache(qc,scope,edited,null);
 assert.equal(qc.getQueryData([...key,'summary']).count,2);assert.deepEqual(qc.getQueryData([...key,'summary']).estimates,{GBP:20});
 assert.equal(qc.getQueryData([...key,'pages']).pages[0].rows.length,2);assert.equal(qc.getQueryData([...key,'detail','c']),null);
});
test('stale component snapshot cannot apply an earlier valuation delta twice',async t=>{
 const qc=fixture(t),a=entry('a',10);qc.setQueryData([...key,'detail','a'],a);qc.setQueryData([...key,'summary'],{count:1,estimates:{GBP:10},recent:[a]});
 await updateCollectionCache(qc,scope,a,entry('a',20));await updateCollectionCache(qc,scope,a,entry('a',30));
 assert.deepEqual(qc.getQueryData([...key,'summary']).estimates,{GBP:30});
});
test('sign-out or changed tenant blocks late private cache repopulation',async t=>{
 const qc=fixture(t);qc.clear();await updateCollectionCache(qc,scope,null,entry('late'));assert.equal(qc.getQueryCache().getAll().length,0);
 qc.setQueryData(['account-coin-workspace',scope.userId],{...scope,tenantId:'another'});await updateCollectionCache(qc,scope,null,entry('late'));assert.equal(qc.getQueryData([...key,'detail','late']),undefined);
});
