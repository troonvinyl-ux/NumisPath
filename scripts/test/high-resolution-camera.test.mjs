import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as nodeModule from 'node:module';
const {stripTypeScriptTypes}=nodeModule;
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
// The project CI also runs on Node 20, where TypeScript supplies the transpiler.
const ts=typeof stripTypeScriptTypes==='function'?null:(await import('typescript')).default;
const transpile=typeof stripTypeScriptTypes==='function'?(s=>stripTypeScriptTypes(s)):(s=>(ts.transpileModule(s,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText));
const url=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const moduleUrl=(p,deps={})=>url(transpile(read(p)).replace(/(['"])@\/lib\/([^'"]+)\1/g,(_,q,name)=>q+deps[name]+q));
const stillUrl=moduleUrl('src/lib/cameraStill.ts');
const zoomUrl=moduleUrl('src/lib/cameraZoom.ts');
const canvasUrl=moduleUrl('src/lib/cameraPhotoCanvas.ts',{cameraStill:stillUrl});
const {captureCameraPhoto}=await import(moduleUrl('src/lib/captureCameraPhoto.ts',{cameraStill:stillUrl,cameraZoom:zoomUrl,cameraPhotoCanvas:canvasUrl}));
const {cameraVideoConstraints}=await import(moduleUrl('src/lib/cameraStream.ts'));
const {cameraPhotoSettings}=await import(stillUrl);
test('requests high resolution independent of displayed viewport',()=>{
 assert.deepEqual(cameraVideoConstraints('environment').width,{ideal:4096,max:4096});
 assert.deepEqual(cameraPhotoSettings({imageWidth:{max:4032},imageHeight:{max:3024}}),{imageWidth:4032,imageHeight:3024});
});
test('coin capture returns untouched sensor bytes and dimensions; fallback uses full intrinsic frame',async()=>{
 const sensor=new Blob(['unmodified sensor bytes'],{type:'image/jpeg'});
 const dimensions=[];
 const original={document:globalThis.document,Image:globalThis.Image,ImageCapture:globalThis.ImageCapture};
 globalThis.document={createElement(){return {width:0,height:0,getContext(){return {drawImage:(...args)=>{if(args.length===9)dimensions.push(args.slice(1));},getImageData:()=>({data:new Uint8ClampedArray(32*32*4).fill(120)})}},toBlob(cb){cb(new Blob(['frame'],{type:'image/jpeg'}));}}}};
 globalThis.Image=class {naturalWidth=4032;naturalHeight=3024;set src(v){queueMicrotask(()=>this.onload?.());}};
 globalThis.ImageCapture=class {async getPhotoCapabilities(){return {imageWidth:{max:4032},imageHeight:{max:3024}};}async takePhoto(){return sensor;}};
 try{
  const video={readyState:2,videoWidth:3840,videoHeight:2160,clientWidth:390,clientHeight:600};
  const track={readyState:'live'};
  const still=await captureCameraPhoto(video,track,2,()=>true,true,true);
  assert.equal(still.method,'still');assert.equal(still.width,4032);assert.equal(still.height,3024);
  assert.equal(await still.file.text(),await sensor.text());
  const frame=await captureCameraPhoto(video,track,2,()=>true,false,true);
  assert.equal(frame.method,'frame');assert.equal(frame.width,3840);assert.equal(frame.height,2160);
  assert.deepEqual(dimensions.at(-1),[0,0,3840,2160,0,0,3840,2160]);
  const legacy=await captureCameraPhoto(video,track,2,()=>true,false,false);
  assert.equal(legacy.width,1920);assert.equal(legacy.height,1080);
 }finally{for(const [key,value] of Object.entries(original)){if(value===undefined)delete globalThis[key];else globalThis[key]=value;}}
});
test('both NumisPath profiles use the existing real camera and do not replace the mask engine',()=>{
 assert.match(read('src/components/features/SharedCaptureCamera.tsx'),/useCaptureCamera\(coin\)/);
 assert.match(read('scripts/build-numispath.mjs'),/NumisPath full coin original/);
 assert.match(read('src/pages/Identify.tsx'),/<NumisSharedScan autoIdentify/);
 assert.match(read('src/components/features/NumisSharedScan.tsx'),/p.autoIdentify&&p.front/);
 assert.match(read('src/components/features/CameraPreview.tsx'),/<video ref=\{camera.attachVideo\}/);
 assert.match(read('src/pages/Identify.tsx'),/useCoinStudio\(front\?\.original\)/);
});
test('black still falls back to a visible frame; black fallback is rejected without accepting the coin',async()=>{
 const saved={document:globalThis.document,Image:globalThis.Image,ImageCapture:globalThis.ImageCapture};
 let videoBlack=false,stillBlack=true,encoded=0;
 const video={readyState:2,videoWidth:640,videoHeight:480};
 globalThis.document={createElement(){const canvas={width:0,height:0,black:false,getContext(){return {
  drawImage(source){canvas.black=source===video?videoBlack:source instanceof globalThis.Image?stillBlack:source.black;},
  getImageData(){const data=new Uint8ClampedArray(32*32*4);for(let i=0;i<data.length;i+=4)data.set(canvas.black?[0,0,0,255]:[43,45,49,255],i);return {data};}
 };},toBlob(cb){encoded++;cb(new Blob(['frame'],{type:'image/jpeg'}));}};return canvas;}};
 globalThis.Image=class {naturalWidth=1280;naturalHeight=960;set src(v){queueMicrotask(()=>this.onload?.());}};
 globalThis.ImageCapture=class {async takePhoto(){return new Blob(['still'],{type:'image/jpeg'});}};
 try{
  const track={readyState:'live'};
  const frame=await captureCameraPhoto(video,track,1,()=>true,true,true);
  assert.equal(frame.method,'frame');assert.equal(encoded,1);
  videoBlack=true;
  await assert.rejects(captureCameraPhoto(video,track,1,()=>true,true,true),/black or empty frame/);
  assert.equal(encoded,1,'Do not encode the black fallback');
  stillBlack=false;
  const still=await captureCameraPhoto(video,track,1,()=>true,true,true);
  assert.equal(still.method,'still');assert.equal(await still.file.text(),'still');
  video.readyState=1;
  await assert.rejects(captureCameraPhoto(video,track,1,()=>true,true,true),/visible camera preview/);
 }finally{for(const [key,value] of Object.entries(saved)){if(value===undefined)delete globalThis[key];else globalThis[key]=value;}}
});
test('identification errors cannot be mislabeled as failed saves',async()=>{
 const {friendlyCoinError}=await import(moduleUrl('src/lib/coinResultPresentation.ts'));
 assert.equal(friendlyCoinError('HTTP 500','identify',true),'Could not identify this coin. Please try again.');
 assert.equal(friendlyCoinError('HTTP 500','save',true),'Could not finish saving. Retry this coin rather than scanning it again.');
 assert.match(read('src/pages/Identify.tsx'),/saving&&!!attempt.current/);
});
