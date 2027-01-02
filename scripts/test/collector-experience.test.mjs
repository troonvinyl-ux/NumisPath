import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
const load=async p=>{if(Number(process.versions.node.split('.')[0])>=22)return import(new URL('../../'+p,import.meta.url).href);const ts=(await import('typescript')).default;return import('data:text/javascript;base64,'+Buffer.from(ts.transpileModule(read(p),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText).toString('base64'));};
test('returning collectors land on collection-aware home, not first-coin welcome',async()=>{
 const {safeReturnTo}=await load('src/lib/authNavigation.ts');
 assert.equal(safeReturnTo(null),'/app');
 assert.equal(safeReturnTo('/app/welcome'),'/app');
 assert.equal(safeReturnTo('/app/welcome?old=1'),'/app');
 assert.equal(safeReturnTo('/app/collection?q=penny'),'/app/collection?q=penny');
 assert.equal(safeReturnTo('//example.com'),'/app');
 assert.match(read('src/pages/Welcome.tsx'),/Navigate to="\/app" replace/);
 assert.match(read('src/pages/AuthCallback.tsx'),/navigate\('\/app',/);
 assert.match(read('scripts/apply-collector-portal.mjs'),/Navigate to="\/app" replace/);
 assert.match(read('src/pages/Overview.tsx'),/home\.isSuccess&&home\.data\.count===0/);
});
test('coin identification leads, with raw photo diagnostics omitted and recovery controls retained',async()=>{
 const ui=read('src/components/features/CoinResult.tsx');
 const profile=read('src/components/features/CoinProfile.tsx');
 assert.match(ui,/<CoinProfile/);assert.match(profile,/<CoinAttribution/);assert.match(read('src/components/features/CoinAttribution.tsx'),/<h2>\{p.title\}<\/h2>/);
 assert.doesNotMatch(ui,/\{warnings\[0\]\}|Retry local cutouts|Identification evidence/);
 assert.match(ui,/<details className="np-photo-diagnostics">[\s\S]*Processing details[\s\S]*\{studioMessage\}/);
 assert.match(read('src/components/features/CoinResultPhotos.tsx'),/<figcaption>\{photo.label\}<\/figcaption>/);
 assert.match(read('src/lib/coinProfile.ts'),/Provisional attribution/);assert.match(ui,/onClick=\{onPrepare\}/);assert.match(ui,/onClick=\{onSave\}/);
 assert.match(profile,/<CoinMarketEstimate/);assert.match(read('src/components/features/CoinMarketEstimate.tsx'),/Estimated value/);assert.match(read('src/components/features/CoinProfileDetails.tsx'),/View matched catalogue record/);
 const {friendlyCoinError}=await load('src/lib/coinResultPresentation.ts');
 assert.equal(friendlyCoinError('HTTP 500 worker internal error','save',true),'Could not finish saving. Retry this coin rather than scanning it again.');
 assert.equal(friendlyCoinError('AI_RESPONSE_INVALID: invalid JSON','identify'),'The identification service could not finish its response. Both photos are retained — try again.');
 assert.equal(friendlyCoinError('COLLECTION_LIMIT_REACHED','save'),'Your collection limit has been reached.');
});

test('collector home and collection have a compact mobile scan-first layout',()=>{
 const overview=read('src/pages/Overview.tsx'),collection=read('src/pages/Collection.tsx'),statistics=read('src/components/features/collection/CabinetStatistics.tsx'),layout=read('src/components/layout/AppLayout.tsx');
 assert.match(overview,/to="\/app\/identify"/);
 assert.match(layout,/aria-label="Quick navigation"/);
 assert.match(layout,/to="\/app\/identify"/);
 assert.match(collection,/params\.get\('view'\)==='grid'\?'grid':'list'/);
 assert.doesNotMatch(collection,/Your private virtual coin cabinet|every recorded detail/);
 assert.doesNotMatch(statistics,/Totals use recorded per-unit|Distinct referenced types|Currency not recorded/);
 assert.match(statistics,/<details/);
});
test('money labels never invent a legacy currency; origins and ordering use actual records',async()=>{
 const {coinAmount,collectionOrigins,sortCabinet}=await load('src/lib/collectionPresentation.ts');
 assert.deepEqual(coinAmount(9169.78,'Currency not recorded'),{amount:'Not available',qualifier:'Currency not recorded'});
 assert.deepEqual(coinAmount(8,'GBP'),{amount:'£8.00',qualifier:''});
 assert.deepEqual(coinAmount(8,'EUR'),{amount:'EUR 8',qualifier:''});
 const coins=[{title:'Penny',quantity:2,country:'United Kingdom',entry:{item:{created_at:'2026-01-01'},sortAt:''}},{title:'Anna',quantity:1,country:'India',entry:{item:{created_at:'2026-01-02'},sortAt:''}}];
 assert.equal(sortCabinet(coins,'recent')[0].title,'Anna');
 assert.equal(sortCabinet(coins,'name')[0].title,'Anna');
 assert.deepEqual(collectionOrigins(coins),[{country:'United Kingdom',count:2},{country:'India',count:1}]);
});
