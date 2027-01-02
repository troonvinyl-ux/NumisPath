import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const read=path=>readFileSync(new URL('../../'+path,import.meta.url),'utf8');
const compile=source=>ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const data=source=>'data:text/javascript;base64,'+Buffer.from(source).toString('base64');
const measurements=data(compile(read('src/lib/coinMeasurements.ts')));
const {parseCoinMeasurement,normaliseCoinMeasurement}=await import(measurements);
const {coinMeasurementsSchema}=await import(data(compile(read('src/lib/validations.ts')).replace("'@/lib/coinMeasurements'",JSON.stringify(measurements)).replace("'zod'",JSON.stringify(import.meta.resolve('zod')))));
const presentation=data(compile(read('src/lib/coinResultPresentation.ts')));
const profile=data(compile(read('src/lib/coinProfile.ts')).replace("'./coinResultPresentation'",JSON.stringify(presentation)));
const valuation=data(compile(read('src/lib/collectionValuation.ts')).replace("'@/lib/coinProfile'",JSON.stringify(profile)));
const precisionError=data(compile(read('src/lib/precisionError.ts')));
const {savedCoinProfile,buildCoinProfile}=await import(profile);
const {recordedCoinEstimate}=await import(valuation);
const shared=read('src/lib/sharedCoins.ts')
 .replace(/^import .* from ['"]@\/lib\/collectorAccess['"];$/m,'const collectorMembership=()=>null;')
 .replace(/^import .* from ['"]@\/lib\/backend['"];$/m,'const getBackend=()=>globalThis.__reviewBackend;')
 .replace(/^import .* from ['"]@\/lib\/photography['"];$/m,'const ANALYSIS_IMAGE_LIMIT=800000,isCollectionPhotoCopy=()=>false;')
 .replace(/^import .* from ['"]@\/lib\/nativeSwishInventory['"];$/m,'const nativeSwishClient=()=>null,NATIVE_COIN_SPECIALISTS=["coins"];')
 .replace("'@/lib/coinProfile'",JSON.stringify(profile)).replace("'@/lib/collectionValuation'",JSON.stringify(valuation))
 .replace("'@/lib/precisionError'",JSON.stringify(precisionError));
const {updateCoinProfile,setCoinPhotoPreference}=await import(data(compile(shared)));
test('collector measurements accept decimal points or commas without inventing missing inputs',()=>{
 for(const [input,expected] of [['4.25',4.25],['4,25',4.25],[' 22.5 ',22.5],['.5',.5]])assert.equal(parseCoinMeasurement(input),expected);
 for(const input of ['', '0','-1','Infinity','1e3','4g','1,2,3','1.000,50'])assert.equal(parseCoinMeasurement(input),undefined);
 assert.equal(normaliseCoinMeasurement('4,25'),'4.25');assert.equal(normaliseCoinMeasurement(''),'');
 assert.equal(coinMeasurementsSchema.safeParse({weight:'4,25',diameter:'',notes:''}).success,true);
 assert.equal(coinMeasurementsSchema.safeParse({weight:'0',diameter:'22.5',notes:''}).success,false);
 assert.equal(coinMeasurementsSchema.safeParse({weight:'',diameter:'',notes:'a'.repeat(601)}).success,false);
});
test('refinement is wired into capture review, with technical details kept out of captions',()=>{
 const result=read('src/components/features/CoinResult.tsx'),form=read('src/components/forms/CoinMeasurements.tsx'),photos=read('src/components/features/CoinResultPhotos.tsx');
 assert.match(result,/onRefine\?:\(values:CoinMeasurementInput\)=>Promise<void>/);assert.match(result,/<CoinMeasurements[\s\S]*onRefine=\{onRefine\}/);
 assert.match(read('src/pages/Identify.tsx'),/onRefine=\{refine\}/);
 assert.match(form,/defaultOpen/);assert.match(form,/zodResolver/);assert.match(form,/inputMode="decimal"/);assert.match(form,/role="alert"/);
 assert.match(photos,/<figcaption>\{photo.label\}<\/figcaption>/);assert.doesNotMatch(photos,/photo\.engine/);
 const estimate=read('src/components/features/CoinMarketEstimate.tsx');assert.match(estimate,/<details className="np-value np-value-disclosure">/);assert.match(estimate,/Estimated value/);assert.match(estimate,/np-estimate-content/);
});
test('collection value keeps the missing-currency explanation behind an arrow',()=>{
 const source=read('src/components/features/collection/CollectionValue.tsx');
 assert.match(source,/<details/);assert.match(source,/<ChevronDown/);assert.match(source,/Not estimated yet/);
 assert.ok(source.indexOf('Some coins have estimates')>source.indexOf('</summary>'));
 assert.match(source,/\/app\/collection\?currency=missing/);assert.doesNotMatch(source,/Currency needed/);
});
test('enlarged capture photographs use a native focus-trapping dialog and Escape handling',()=>{
 const dialog=read('src/components/features/CoinPhotoDialog.tsx');assert.match(dialog,/<dialog/);assert.match(dialog,/showModal\(\)/);assert.match(dialog,/onCancel=/);assert.match(dialog,/node\?\.close\(\)/);
});
test('saved refinement preserves original evidence and clears an estimate for the previous match',async t=>{
 const oldValue={valuation:{valuationLow:10,valuationMid:20,valuationHigh:30,currency:'GBP',primaryEvidenceSource:'browse_ai_blend'}};
 let row={id:'coin',tenant_id:'tenant',specialist_id:'coins',status:'identified',updated_at:'2026-12-23T00:00:00Z',valuation_low:10,valuation_mid:20,valuation_high:30,media:['front','back'],weight_grams:2,dimensions_mm:{diameter:20},attributes:{valuation_currency:'GBP',source_scan:{confirmed_candidate:{title:'Old match'},all_candidates:{identification:{title:'Old match'}}},_numispath_profile:{valuation:oldValue}}};
 const originals=JSON.stringify(row.media),scan=JSON.stringify(row.attributes.source_scan);
 globalThis.__reviewBackend={auth:{getSession:async()=>({data:{session:{user:{id:'collector'}}},error:null})},rpc:()=>({abortSignal:async()=>({data:{tenant_id:'tenant',niche_id:'coins'},error:null})}),from:()=>{
  let patch;const query={select(){return query;},eq(){return query;},in(){return query;},abortSignal(){return query;},update(value){patch=value;return query;},maybeSingle:async()=>{if(patch)row={...row,...patch};return {data:row,error:null};}};return query;
 }};
 t.after(()=>delete globalThis.__reviewBackend);
 const scope={userId:'collector',tenantId:'tenant',collector:{used:1,limit:250}};
 await updateCoinProfile(scope,'coin',{refinement:{candidate:{title:'New match',confidence:.7},raw:{identification:{title:'New match'}},notes:'Measured',measurements:{weight:'4.25',diameter:'22.5'}},corrections:{weight:'4.25',diameter:'22.5'}});
 assert.equal(JSON.stringify(row.media),originals);assert.equal(JSON.stringify(row.attributes.source_scan),scan);
 assert.deepEqual(row.attributes._numispath_profile.previousValuation,oldValue);assert.equal(row.valuation_mid,null);
 assert.equal(recordedCoinEstimate(row).value,undefined);
 const saved=savedCoinProfile(row),view=buildCoinProfile(saved.candidate,saved.raw,saved.valuation,saved.weight,saved.diameter,saved.corrections);
 assert.equal(saved.candidate.title,'New match');assert.equal(saved.weight,'4.25');assert.equal(saved.diameter,'22.5');assert.equal(view.market.display,'');
 const fresh={valuation:{valuationLow:30,valuationMid:40,valuationHigh:50,currency:'EUR',primaryEvidenceSource:'browse_ai_blend'}};
 await updateCoinProfile(scope,'coin',{valuation:fresh});assert.deepEqual(recordedCoinEstimate(row),{value:40,currency:'EUR'});
 await updateCoinProfile(scope,'coin',{valuation:{success:false,valuation:{valuationLow:1,valuationMid:2,valuationHigh:3,currency:'GBP'}}});
 assert.equal(row.valuation_mid,null);assert.equal(recordedCoinEstimate(row).value,undefined);
});
test('existing SWISH seller can edit the same coin and bulk currency only fills missing entries',async t=>{
 let row={id:'coin',tenant_id:'tenant',specialist_id:'coins',status:'listed',updated_at:'2026-12-31',valuation_mid:15,media:['front','back'],attributes:{source_scan:{confirmed_candidate:{title:'Roman coin'}},unrelated:{preserve:true}}};
 let writes=0;
 globalThis.__reviewBackend={auth:{getSession:async()=>({data:{session:{user:{id:'seller'}}},error:null})},rpc:()=>({abortSignal:async()=>({data:{tenant_id:'tenant',niche_id:'coins'},error:null})}),from:()=>{
  let patch;const query={select(){return query;},eq(){return query;},in(){return query;},abortSignal(){return query;},update(value){writes++;patch=value;return query;},maybeSingle:async()=>{if(patch)row={...row,...patch};return {data:row,error:null};}};return query;
 }};
 t.after(()=>delete globalThis.__reviewBackend);
 const scope={userId:'seller',tenantId:'tenant'};
 await updateCoinProfile(scope,'coin',{corrections:{title:'Corrected Roman coin',metal:'Silver',diameter:'20.5'}});
 assert.equal(savedCoinProfile(row).corrections.title,'Corrected Roman coin');
 assert.equal(savedCoinProfile(row).diameter,'20.5');
 assert.equal(row.status,'listed');assert.deepEqual(row.media,['front','back']);assert.deepEqual(row.attributes.unrelated,{preserve:true});
 await updateCoinProfile(scope,'coin',{corrections:{currency:'GBP'},onlyMissingCurrency:true});
 assert.deepEqual(recordedCoinEstimate(row),{value:15,currency:'GBP'});
 assert.equal(await updateCoinProfile(scope,'coin',{corrections:{currency:'EUR'},onlyMissingCurrency:true}),false);
 assert.equal(writes,2);assert.equal(recordedCoinEstimate(row).currency,'GBP');
 await assert.rejects(updateCoinProfile(scope,'coin',{valuation:{currency:'GBP'}}),/private collector/);
 assert.equal(writes,2);
 await setCoinPhotoPreference(scope,'coin','front','original');
 assert.equal(row.attributes._numispath_photo_choices.front,'original');assert.deepEqual(row.media,['front','back']);
 await assert.rejects(setCoinPhotoPreference(scope,'coin','unrelated','prepared'),/association/);
 assert.equal(writes,3);
});
