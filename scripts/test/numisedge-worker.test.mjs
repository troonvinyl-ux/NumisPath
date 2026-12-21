/** Run with: node scripts/test/numisedge-worker.test.mjs /path/to/originals
 * Requires Python Pillow for JPEG decoding; the actual bundled browser worker runs in worker_threads.
 */
import {build} from 'esbuild';
import {Worker} from 'node:worker_threads';
import {readFile,writeFile,readdir,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {inflateSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
const images=process.argv[2];
if(!images)throw Error('Supply a folder of original JPEG coin photos');
const dir=await mkdtemp(join(tmpdir(),'numisedge-eight-'));
try{
 const out=join(dir,'worker.mjs');
 await build({entryPoints:['src/workers/numisEdgeLearning.worker.ts'],bundle:true,format:'esm',outfile:out,platform:'node',banner:{js:"import { parentPort } from 'node:worker_threads'; globalThis.self={postMessage:(m,o)=>parentPort.postMessage(m,o?.transfer||[])}; parentPort.on('message',data=>self.onmessage({data}));"}});
 await build({entryPoints:['src/lib/pixelhoover/removeCoinBackground.ts'],bundle:true,format:'esm',outfile:join(dir,'frozen.mjs'),platform:'node'});
 const {detectCoinFence,cutoutFromFence}=await import(pathToFileURL(join(dir,'frozen.mjs')));
 const request=async(req,transfer)=>{const worker=new Worker(out);try{return await new Promise((res,rej)=>{worker.once('message',m=>m.kind==='error'?rej(Error(m.message)):res(m));worker.once('error',rej);worker.postMessage(req,transfer);})}finally{await worker.terminate()}};
 const names=(await readdir(images)).filter(n=>/^IMG_(0592|0593|0621|0622|0623|0625|0626|0627).*\.jpe?g$/i.test(n)).sort(),report=[];
 assert.equal(names.length,8);
 for(const filename of names){
  const original=resolve(images,filename),raw=join(dir,'pixels.raw');
  const decode=spawnSync('python',['-c','from PIL import Image,ImageOps;import sys,json; im=ImageOps.exif_transpose(Image.open(sys.argv[1])).convert("RGBA"); open(sys.argv[2],"wb").write(im.tobytes());print(json.dumps(im.size))',original,raw],{encoding:'utf8'});
  if(decode.status!==0)throw Error(decode.stderr);
  const [width,height]=JSON.parse(decode.stdout),bytes=await readFile(raw);
  const data=new Uint8ClampedArray(bytes),referenceData=new Uint8ClampedArray(bytes);
  const start=performance.now();
  const prediction=await request({kind:'predict',width,height,data,version:'angular-consensus-v3-2.0.0-4d37fa81'},[data.buffer]);
  const inferenceMs=Math.round(performance.now()-start);
  assert.equal(data.byteLength,0);assert.equal(prediction.mask.length,width*height);
  assert(prediction.mask.every(v=>v===0||v===255));
  const fence=detectCoinFence({width,height,data:referenceData});
  // Compare the frozen crop's protected source sample decisions with the lab mask.
  const crop=cutoutFromFence({width,height,data:referenceData},fence);
  const b=crop.originalBounds,rawSquare=Math.max(b.right-b.left,b.bottom-b.top)+32,scale=Math.min(1,512/rawSquare);
  const offsetX=rawSquare/2-(b.left+b.right)/2,offsetY=rawSquare/2-(b.top+b.bottom)/2;
  for(let y=0;y<crop.image.height;y++)for(let x=0;x<crop.image.width;x++){
   const sx=Math.round(x/scale-offsetX),sy=Math.round(y/scale-offsetY),expected=sx<0||sy<0||sx>=width||sy>=height?0:prediction.mask[sy*width+sx];
   assert.equal(crop.image.data[(y*crop.image.width+x)*4+3],expected,filename+' original-coordinate consistency');
  }
  const input=prediction.mask.slice(),edited=prediction.mask.slice();const chosen=edited.indexOf(255);
  assert(chosen>=0);edited[chosen]=0;
  const result=await request({kind:'export',width,height,raw:input,edited,settings:{threshold:128,feather:0,choke:0}},[input.buffer,edited.buffer]);
  assert.equal(result.stats.changed,1);assert.equal(result.stats.diffPercent,100/(width*height));
  assert.equal(result.verified[chosen],0);
  const png=Buffer.from(await result.verifiedPng.arrayBuffer());assert.equal(png[25],0);assert.equal(png.readUInt32BE(16),width);assert.equal(png.readUInt32BE(20),height);
  let pos=8;const blocks=[];while(pos<png.length){const n=png.readUInt32BE(pos);if(png.toString('ascii',pos+4,pos+8)==='IDAT')blocks.push(png.subarray(pos+8,pos+8+n));pos+=n+12;}
  const decoded=inflateSync(Buffer.concat(blocks));for(let y=0;y<height;y++)assert.deepEqual(decoded.subarray(y*(width+1)+1,(y+1)*(width+1)),Buffer.from(result.verified.subarray(y*width,(y+1)*width)));
  assert.equal(createHash('sha256').update(referenceData).digest('hex'),createHash('sha256').update(bytes).digest('hex'));
  report.push({filename,width,height,inferenceMs,baselineMatchesFrozenCrop:true,sourceRgbUnchanged:true,changedPixels:result.stats.changed,binaryPngExact:true});
  console.log(JSON.stringify(report.at(-1)));
 }
 console.log('PASS: all eight original photographs, uncropped frozen prediction, one-pixel correction, exact single-channel PNG and unchanged source RGB.');
}finally{await rm(dir,{recursive:true,force:true})}
