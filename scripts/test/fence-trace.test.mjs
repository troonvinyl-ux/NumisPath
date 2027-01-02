import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {loadEngine} from './support/numisedge-loader.mjs';
const text=readFileSync(new URL('../../src/pages/studio/fence-engine.ts',import.meta.url),'utf8');
const compiled=ts.transpileModule(text,{compilerOptions:{module:ts.ModuleKind.ES2020,target:ts.ScriptTarget.ES2020}}).outputText;
const {FenceFollower,DEFAULT_TRACE_OPTIONS,measureTrace,knownBoundary}=await import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'));
const {fixtures,dispose}=await loadEngine();after(dispose);
test('independent follower does not import or invoke a segmentation engine, mask, or shape fitter',()=>{
 assert.doesNotMatch(text,/^import\s/m);assert.doesNotMatch(text,/processImage\(|fillPolygon\(|render\(|segmentation\(/);
});
test('featureless photograph stops without inventing a contour',()=>{
 const image={width:64,height:64,data:new Uint8ClampedArray(64*64*4).fill(128)};
 const t=new FenceFollower(image,{x:15,y:30},{x:15,y:18},DEFAULT_TRACE_OPTIONS),s=t.advance();
 assert.equal(s.status,'lost');assert.equal(s.nodes.length,1);assert.equal(s.gapCount,0);
});
for(const id of ['circle','square','hexagon','hammered','contrasting'])test('guided local follower can traverse '+id+' control without modifying the input',()=>{
 const {image,truth}=fixtures.syntheticFixture(id,320),before=image.data.slice(),y=160,y2=145,w=image.width;
 // Ground truth supplies TWO guide coordinates only, as if a tester clicked the rim.
 // No truth array or expected shape enters the follower.
 const at=row=>truth.subarray(row*w,(row+1)*w).indexOf(1)-.5;
 const t=new FenceFollower(image,{x:at(y),y},{x:at(y2),y:y2},DEFAULT_TRACE_OPTIONS);
 let s=t.snapshot();while(s.status==='following')s=t.advance();
 const score=measureTrace(s.nodes,knownBoundary(truth,w,image.height));
 assert.equal(s.status,'returned');assert.ok(score.precision>=.98);assert.ok(score.coverage>=.98);assert.deepEqual(image.data,before);
});
test('standalone page is exposed in both frontend entrypoints and uses its own incremental trace controls',()=>{
 const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
 const page=read('src/pages/studio/FenceTrace.tsx'),app=read('src/App.tsx'),build=read('scripts/build-numispath.mjs');
 assert.match(app,/path="\/studio\/fence" element=\{<FenceTrace\/>\}/);
 assert.match(build,/await build\(config\)/);
 assert.match(build,/same workspace that is shown in OnSpace/);
 assert.match(page,/new FenceFollower\(/);assert.match(page,/requestAnimationFrame\(tick\)/);assert.match(page,/current.advance\(\)/);assert.match(page,/Step once/);
 assert.doesNotMatch(page,/processImage\(|runInWorker\(|useNumisEdgeLab\(/);
});
