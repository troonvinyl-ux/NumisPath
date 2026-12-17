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
 assert.match(read('src/pages/Overview.tsx'),/q\.isSuccess&&q\.data\.length===0/);
});
test('coin identification leads, with raw photo diagnostics omitted and recovery controls retained',async()=>{
 const ui=read('src/components/features/CoinResult.tsx');
 assert.ok(ui.indexOf('<h2>{title}</h2>')<ui.indexOf('className="np-photo-pair"'));
 assert.doesNotMatch(ui,/\{studioMessage\}|\{warnings\[0\]\}|Retry local cutouts|Identification evidence/);
 assert.match(ui,/Provisional identification/);assert.match(ui,/onClick=\{onPrepare\}/);assert.match(ui,/onClick=\{onSave\}/);
 assert.match(ui,/Estimated value/);assert.match(ui,/View catalogue reference/);
 const {friendlyCoinError}=await load('src/lib/coinResultPresentation.ts');
 assert.equal(friendlyCoinError('HTTP 500 worker internal error','save',true),'Could not finish saving. Retry this coin rather than scanning it again.');
 assert.equal(friendlyCoinError('COLLECTION_LIMIT_REACHED','save'),'Your collection limit has been reached.');
});
