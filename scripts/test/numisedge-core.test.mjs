import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadEngine } from './support/numisedge-loader.mjs';
const {engine,fixtures,dispose}=await loadEngine();after(dispose);
test('shared renderer preserves every decoded foreground RGB pixel exactly',()=>{
 const {image,truth}=fixtures.syntheticFixture('multicolour',160),before=image.data.slice(),output=engine.render(image,truth),b=output.sourceBounds,bw=b.right-b.left+1,bh=b.bottom-b.top+1,ox=Math.floor((output.width-bw)/2),oy=Math.floor((output.height-bh)/2);let retained=0;
 for(let y=0;y<output.height;y++)for(let x=0;x<output.width;x++){const i=(y*output.width+x)*4;if(!output.data[i+3])continue;retained++;const sx=x-ox+b.left,sy=y-oy+b.top,j=sy*image.width+sx;assert.equal(truth[j],1);assert.deepEqual(output.data.subarray(i,i+4),image.data.subarray(j*4,j*4+4));}
 assert.equal(retained,truth.reduce((a,v)=>a+v,0));assert.deepEqual(image.data,before);assert.equal(output.width,output.height);
});
test('projection maps mask cells without resampling source RGB',()=>{assert.deepEqual([...engine.projectMask(new Uint8Array([1,0,0,1]),2,2,4,4)],[1,1,0,0,1,1,0,0,0,0,1,1,0,0,1,1]);});
test('objective overlap metrics detect missing and extra foreground',()=>{const truth=new Uint8Array([1,1,0,0]),actual=new Uint8Array([1,0,1,0]),m=engine.accuracy(actual,truth,2,2,1);assert.equal(m.iou,1/3);assert.equal(m.dice,.5);assert.equal(m.precision,.5);assert.equal(m.recall,.5);assert.equal(m.falsePositive,1);assert.equal(m.falseNegative,1);});
test('no cleanup by default; raw mask survives optional common cleanup',()=>{const {image}=fixtures.syntheticFixture('circle',160),a=engine.processImage('colour',image,{},false),b=engine.processImage('colour',image,{},true);assert.deepEqual(a.rawForegroundMask,b.rawForegroundMask);assert.deepEqual(a.foregroundMask,a.rawForegroundMask);});
test('invalid input and invalid configuration are explicit errors',()=>{assert.throws(()=>engine.processImage('colour',{width:20,height:20,data:new Uint8ClampedArray(1)}));const {image}=fixtures.syntheticFixture('circle',80);assert.throws(()=>engine.processImage('radial',image,{minimumRadius:.4,maximumRadius:.2}));assert.throws(()=>engine.processImage('region',image,{seeds:'unknown'}));});
test('five algorithms do not import each other, legacy engine, backend or React',()=>{for(const file of ['colour-segmentation','background-region-growing','gradient-contour','texture-segmentation','radial-optical-boundary']){const source=readFileSync(new URL('../../src/lib/numisedge/algorithms/'+file+'.ts',import.meta.url),'utf8');assert.doesNotMatch(source,/from ['"][^'"]*(algorithms|localCoin|react|supabase|sharedCoins)|fetch\(|processImage\(/);}});
test('studio uses dedicated worker and exposes failure records',()=>{const worker=readFileSync(new URL('../../src/lib/numisedge.worker.ts',import.meta.url),'utf8'),hook=readFileSync(new URL('../../src/hooks/useNumisEdgeLab.ts',import.meta.url),'utf8');assert.match(worker,/processImage\(data.id,data.processing/);assert.doesNotMatch(worker,/prepareLocalCoin|swish|fetch\(|supabase/);assert.match(hook,/failedExperiment/);});
