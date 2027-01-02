import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
test('signed-in native shell keeps scan and home available while workspace totals load',()=>{
 const shell=read('src/components/layout/AppLayout.tsx'),home=read('src/pages/Overview.tsx'),css=read('src/components/layout/nativeCollectorShell.css');
 assert.match(shell,/homePage\|\|accountPage\|\|identifying/);
 assert.match(shell,/aria-label="Quick navigation"/);assert.match(shell,/np-camera-tab/);
 assert.match(css,/grid-template-columns:repeat\(5,minmax\(0,1fr\)\)/);
 assert.ok(home.indexOf('to="/app/identify"')<home.indexOf('Updating collection totals'));
 assert.match(home,/useCollectionSummary\(scope\)/);assert.match(home,/enabled:!!scope/);assert.doesNotMatch(home,/readCoinsForScope/);
 assert.match(shell,/<Suspense fallback=\{<RouteLoading\/>\}/);
});
test('warm scanner imports code only, reuses an already-verified account scope and preserves server checks',()=>{
 const shell=read('src/components/layout/AppLayout.tsx'),id=read('src/pages/Identify.tsx'),shared=read('src/lib/sharedCoins.ts');
 assert.match(shell,/import\('@\/pages\/Identify'\)/);
 assert.doesNotMatch(shell,/readCoins|readCollectorPage|fetchQuery/);
 assert.match(id,/Promise\.all\(\[prepareCoinIdentification\(front,back\),account\.scope\?Promise\.resolve\(account\.scope\):coinScope\(\)\]\)/);
 assert.match(shared,/export async function identifyCoin[\s\S]*?await verifyScope\(scope\)/);
 assert.match(id,/await saveCoin\(/);assert.match(id,/await saveHooverStudio\(/);
});
test('tools remain accessible in the signed-in shell and through public routes',()=>{
 const app=read('src/App.tsx'),tools=read('src/pages/Tools.tsx');
 assert.match(app,/path="\/tools" element=\{<Tools\/>\}/);
 assert.match(app,/path="tools" element=\{<Tools embedded\/>\}/);
 assert.match(tools,/embedded\?'\/app\/tools':'\/tools'/);
});
