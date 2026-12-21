import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {inflateSync} from 'node:zlib';
const dir=await mkdtemp(join(tmpdir(),'numisedge-test-'));
try{
 for(const name of ['maskEditorEngine','maskPng']){
  await build({entryPoints:['src/lib/learningLab/'+name+'.ts'],bundle:true,platform:'node',format:'esm',outfile:join(dir,name+'.mjs')});
 }
 const {MaskEditorEngine,rasterizeFence,refineMask,maskStats,DEFAULT_REFINEMENT}=await import(pathToFileURL(join(dir,'maskEditorEngine.mjs')));
 const {encodeMaskPng}=await import(pathToFileURL(join(dir,'maskPng.mjs')));
 const w=160,h=141,poly=[{x:25,y:25},{x:100,y:25},{x:100,y:58},{x:125,y:58},{x:125,y:120},{x:25,y:120}];
 const raw=rasterizeFence(poly,w,h);
 assert.equal(raw[40*w+40],255);assert.equal(raw[40*w+115],0);assert.equal(raw[80*w+115],255);
 const original=raw.slice(),engine=new MaskEditorEngine(w,h,raw);
 engine.begin();engine.stroke({x:100,y:40},{x:100,y:90},10,1,false);engine.commit();
 const erased=engine.snapshot();assert.notDeepEqual(erased,raw);assert.equal(engine.sample(100,70),0);
 engine.undo();assert.deepEqual(engine.snapshot(),raw);engine.redo();assert.deepEqual(engine.snapshot(),erased);
 engine.lasso([{x:130,y:30},{x:150,y:30},{x:150,y:50},{x:130,y:50}],true);assert.equal(engine.sample(140,40),255);
 engine.undo();assert.deepEqual(engine.snapshot(),erased);engine.redo();assert.equal(engine.sample(140,40),255);
 assert.deepEqual(engine.baseline(),original);assert.deepEqual(raw,original);
 engine.reset();assert.deepEqual(engine.snapshot(),raw);engine.undo();assert.equal(engine.sample(140,40),255);
 const refined=refineMask(raw,w,h,{...DEFAULT_REFINEMENT,choke:2,feather:1});
 assert(maskStats(raw,refined).valid);assert(maskStats(raw,refined).changed>0);
 assert.deepEqual(refineMask(raw,w,h,DEFAULT_REFINEMENT),raw);
 assert.equal(maskStats(raw,new Uint8Array(w*h)).valid,false);
 assert.equal(maskStats(raw,new Uint8Array(w*h).fill(255)).valid,false);
 // PNG header + decompressed pixels: actual color type 0, one channel, no quantization.
 const bytes=Buffer.from(await (await encodeMaskPng(refined,w,h)).arrayBuffer());
 assert.equal(bytes.readUInt32BE(16),w);assert.equal(bytes.readUInt32BE(20),h);
 assert.equal(bytes[24],8);assert.equal(bytes[25],0);
 let pos=8;const chunks=[];while(pos<bytes.length){const n=bytes.readUInt32BE(pos);if(bytes.toString('ascii',pos+4,pos+8)==='IDAT')chunks.push(bytes.subarray(pos+8,pos+8+n));pos+=12+n;}
 const data=inflateSync(Buffer.concat(chunks));for(let y=0;y<h;y++){assert.equal(data[y*(w+1)],0);assert.deepEqual(data.subarray(y*(w+1)+1,(y+1)*(w+1)),Buffer.from(refined.subarray(y*w,(y+1)*w)));}
 console.log('PASS: irregular polygon, exact baseline, multi-tile stroke, undo/redo, lasso, reset, refinement, binary validity and grayscale PNG byte integrity.');
}finally{await rm(dir,{recursive:true,force:true});}
