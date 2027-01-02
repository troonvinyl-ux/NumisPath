import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import ts from 'typescript';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
test('comparative studio uses isolated NumisEdge workers and no paid or inventory call',()=>{
 const code=read('src/pages/studio/StudioTest.tsx');
 const parsed=ts.createSourceFile('StudioTest.tsx',code,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 assert.deepEqual(parsed.parseDiagnostics,[]);
 assert.match(code,/useNumisEdgeLab\(\)/);
 assert.match(code,/NUMISEDGE_VERSION/);
 const adapter=read('src/lib/numisedgeBrowser.ts'),worker=read('src/lib/numisedge.worker.ts');
 assert.match(adapter,/new Worker\(new URL\('\.\/numisedge.worker.ts'/);
 assert.match(adapter,/URL.revokeObjectURL/);
 assert.match(worker,/processImage\(data.id,data.processing/);
 assert.doesNotMatch(worker,/prepareLocalCoin|functions\.invoke|supabase/);
 assert.doesNotMatch(code,/functions\.invoke|swish-coin-image-enhance|\.insert\(|supabase/);
});
test('the exact bench route and original listing route are both packaged',()=>{
 const script=read('scripts/build-numispath.mjs'), app=read('src/App.tsx');
 assert.match(script,/await build\(config\)/);
 assert.match(app,/path="\/studio" element=\{<StudioTest\/>\}/);
 assert.match(read('vite.config.ts'),/build/);
 assert.match(app,/path="\/studio" element=\{<StudioTest\/>\}/);
 assert.match(app,/path="listings" element=\{<SellerEntry\/>\}/);
});
test('ten fixed image assets match the provenance inventory',()=>{
 const dir=new URL('../../public/studio/samples/',import.meta.url);
 const manifest=read('public/studio/samples/README.txt');
 const ids=readdirSync(dir).filter(x=>x.endsWith('.jpg')).sort();
 assert.equal(ids.length,10);
 for(const id of ids){const bytes=readFileSync(new URL(id,dir));assert.equal(bytes[0],255);assert.equal(bytes[1],216);const hash=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');assert.ok(manifest.includes(hash),id+' fixture changed');}
});

test('studio defaults to two contenders and permits optional threshold / archived single-method runs',()=>{
 const controls=read('src/components/features/numisedge/LabControls.tsx'),hook=read('src/hooks/useNumisEdgeLab.ts'),page=read('src/pages/studio/StudioTest.tsx');
 assert.match(controls,/useState<AlgorithmId\[\]>\(\['outside','outline'\]\)/);
 assert.match(controls,/FOCUSED_ALGORITHMS\.filter\(id=>comparison\.includes\(id\)\)/);
 assert.match(controls,/Show earlier experiments/);assert.match(controls,/ARCHIVED_ALGORITHMS/);
 assert.match(hook,/useState\('01'\)/);
 assert.match(page,/Quick cutout comparison/);assert.match(page,/Detailed diagnostics, masks, boundaries and metrics/);
});
