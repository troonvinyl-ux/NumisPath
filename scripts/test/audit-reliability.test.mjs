import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
const load=async p=>{
 const result=ts.transpileModule(read(p),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext},reportDiagnostics:true});
 assert.deepEqual(result.diagnostics?.filter(d=>d.category===ts.DiagnosticCategory.Error)||[],[]);
 return import('data:text/javascript;base64,'+Buffer.from(result.outputText).toString('base64'));
};
const {OperationEpoch}=await load('src/lib/operationEpoch.ts');
const {renderCoverageExperiment}=await load('src/lib/numisedge/experiments/coverageRenderer.ts');
function fixture(){
 const width=12,height=12,data=new Uint8ClampedArray(width*height*4),mask=new Uint8Array(width*height);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const i=y*width+x,inside=x>=2&&x<=9&&y>=2&&y<=9&&(x<7||y<7);
  mask[i]=inside?1:0;data.set(inside?[83,61,37,255]:[255,0,255,255],i*4);
 }
 return {image:{width,height,data},mask};
}
test('only the latest asynchronous operation may publish after reset or replacement',()=>{
 const epoch=new OperationEpoch(),first=epoch.begin();assert.equal(first(),true);
 epoch.invalidate();assert.equal(first(),false);
 const second=epoch.begin(),third=epoch.begin();assert.equal(second(),false);assert.equal(third(),true);
 epoch.invalidate();assert.equal(third(),false);
});
test('coverage experiment preserves source and mask, keeps irregular corners and original RGB',()=>{
 const {image,mask}=fixture(),before=image.data.slice(),maskBefore=mask.slice();
 const result=renderCoverageExperiment(image,mask,{padding:2,maxSide:32});
 assert.deepEqual(image.data,before);assert.deepEqual(mask,maskBefore);
 assert.deepEqual(result.sourceBounds,{left:2,top:2,right:10,bottom:10});
 assert.equal(result.width,12);assert.equal(result.height,12);
 for(let i=0;i<result.data.length;i+=4){
  if(result.data[i+3])assert.deepEqual(Array.from(result.data.slice(i,i+3)),[83,61,37]);
  else assert.deepEqual(Array.from(result.data.slice(i,i+4)),[0,0,0,0]);
 }
 assert.equal(result.data[(8*12+8)*4+3],0);assert.equal(result.data[(4*12+4)*4+3],255);
});
test('bounded supersampling creates partial coverage without magenta background contamination',()=>{
 const {image,mask}=fixture(),result=renderCoverageExperiment(image,mask,{padding:2,maxSide:5});
 assert.equal(result.width,5);assert.ok(result.data.some((v,i)=>i%4===3&&v>0&&v<255));
 for(let i=0;i<result.data.length;i+=4)if(result.data[i+3])assert.deepEqual(Array.from(result.data.slice(i,i+3)),[83,61,37]);
});
test('experiment retains existing transparency and rejects invalid input',()=>{
 const {image,mask}=fixture();for(let i=3;i<image.data.length;i+=4)image.data[i]=128;
 const result=renderCoverageExperiment(image,mask,{padding:2,maxSide:5});
 assert.ok(result.data.every((v,i)=>i%4!==3||v<=128));
 assert.throws(()=>renderCoverageExperiment(image,new Uint8Array(mask.length)),/empty/);
 assert.throws(()=>renderCoverageExperiment(image,mask,{maxSide:0}),/bounds/);
 const invalid=mask.slice();invalid[0]=2;assert.throws(()=>renderCoverageExperiment(image,invalid),/Binary/);
 assert.throws(()=>renderCoverageExperiment({...image,width:1.5},mask),/raster/);
});
test('collector pagination is explicit and full-collection filters are not implied',()=>{
 const page=read('src/pages/Collection.tsx');
 assert.match(page,/useEffect\(\(\)=>\{if\(a\.scope&&fullSearch&&online&&hasNextPage&&!isFetching&&!isFetchNextPageError/);
 assert.match(page,/Load next 40 records/);assert.match(page,/loaded records only/);
 assert.match(page,/paged\.isFetchNextPageError/);assert.match(page,/a\.retryWorkspace/);
});
test('retakes gate identification responses and saved photos have an original fallback',()=>{
 const identify=read('src/pages/Identify.tsx'),photo=read('src/components/features/ExistingCoinPhoto.tsx');
 assert.match(identify,/identificationGeneration\.current\+\+/);
 assert.match(identify,/if\(!alive\.current\|\|generation!==identificationGeneration\.current\|\|attempt\.current!==capture\)return;setSelected\(0\);setResult\(identified\)/);
 assert.match(photo,/const shown=choice==='original'\?original:/);
 assert.match(photo,/if\(e\.currentTarget\.src!==original\)e\.currentTarget\.src=original/);
});
test('saved-photo requests abort on unmount and retry keeps the verified original',()=>{
 const photo=read('src/components/features/ExistingCoinPhoto.tsx');
 assert.match(photo,/useEffect\(\(\)=>\(\)=>\{active\.current\?\.abort\(\)/);
 assert.match(photo,/if\(controller\.signal\.aborted\)\{URL\.revokeObjectURL\(photo\.url\);return;\}/);
 assert.match(photo,/controller\.signal\.throwIfAborted\(\);await verifyScope\(scope\)/);
 assert.match(photo,/Could not improve photo\. Original kept\./);
 assert.match(photo,/Improve photo/);
 assert.match(photo,/active\.current=undefined/);
});
test('workspace retry remains available without scope and refreshed totals are not fabricated',()=>{
 const collection=read('src/pages/Collection.tsx'),home=read('src/pages/Overview.tsx');
 assert.match(collection,/if\(!previous\|\|a\.workspaceError\|\|source\.isError\)\{[\s\S]*a\.retryWorkspace\(\)/);
 assert.match(home,/if\(!scope\|\|a\.workspaceError\)void a\.retryWorkspace\(\)/);
 assert.match(home,/count=home\.data\?\.count/);
 assert.match(home,/Collection totals unavailable/);
 assert.match(home,/Showing last loaded totals/);
});
test('changed TypeScript sources parse without syntax diagnostics (not a type check)',()=>{
 for(const path of ['src/pages/Identify.tsx','src/pages/Collection.tsx','src/pages/Overview.tsx','src/components/features/ExistingCoinPhoto.tsx','src/hooks/useCoinStudio.ts','src/hooks/useStudioCamera.ts','src/lib/photography.ts','src/lib/localCoinPhoto.ts','src/lib/operationEpoch.ts','src/lib/numisedge/experiments/coverageRenderer.ts']){
  const parsed=ts.createSourceFile(path,read(path),ts.ScriptTarget.Latest,true);
  assert.deepEqual(parsed.parseDiagnostics.map(d=>ts.flattenDiagnosticMessageText(d.messageText,'\n')),[],path);
 }
});
test('presentation experiment is not wired into production segmentation or scanner',()=>{
 for(const path of ['src/lib/pixelhoover/studio.ts','src/lib/pixelhoover/removeCoinBackground.ts','src/lib/localCoinPhoto.ts','src/pages/Identify.tsx'])assert.doesNotMatch(read(path),/coverageRenderer|renderCoverageExperiment/);
});
