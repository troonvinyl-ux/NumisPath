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
 globalThis.document={createElement(){return {width:0,height:0,getContext(){return {drawImage:(...args)=>{if(args.length===9)dimensions.push(args.slice(1));},getImageData(){return {data:new Uint8ClampedArray(32*32*4).fill(255)}}}},toBlob(cb){cb(new Blob(['frame'],{type:'image/jpeg'}));}}}};
 globalThis.Image=class {naturalWidth=4032;naturalHeight=3024;set src(v){queueMicrotask(()=>this.onload?.());}};
 globalThis.ImageCapture=class {async getPhotoCapabilities(){return {imageWidth:{max:4032},imageHeight:{max:3024}};}async takePhoto(){return sensor;}};
 try{
  const video={videoWidth:3840,videoHeight:2160,clientWidth:390,clientHeight:600};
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
 assert.match(read('src/components/features/SharedCaptureCamera.tsx'),/useCaptureCamera\(coin(?:,precision,autoCapture)?\)/);
 assert.match(read('scripts/build-legacy-numispath.mjs'),/NumisPath full coin original/);
 assert.match(read('scripts/build-numispath.mjs'),/await build\(config\)/);
 assert.match(read('src/pages/Identify.tsx'),/<NumisSharedScan diameter=\{precisionSource\.current\?diameter:undefined\}/);
 assert.match(read('src/components/features/NumisSharedScan.tsx'),/autoCapture=\{auto&&!precision&&!p\.singleRetake\}/);
 assert.match(read('src/components/features/NumisSharedScan.tsx'),/onDone=\{\(\)=>\{if\(!p\.singleRetake&&!busy&&p\.front&&p\.back\)/);
 assert.match(read('src/components/features/CameraPreview.tsx'),/<video ref=\{camera.attachVideo\}/);
 assert.match(read('src/pages/Identify.tsx'),/useCoinStudio\(front\?\.file\)/);
});
