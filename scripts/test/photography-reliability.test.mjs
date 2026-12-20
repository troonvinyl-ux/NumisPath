import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const source=readFileSync(new URL('../../src/lib/photography.ts',import.meta.url),'utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const {prepareOriginal,prepareCoinIdentification,identificationPhoto,combinePhotos}=await import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'));
function browser(t){
 const previous=new Map(['Image','document'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
 t.after(()=>{for(const [key,descriptor] of previous){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}});
 const state={decoded:0,encoded:0,canvases:[],revoked:[],failDecode:false,failEncode:false};
 globalThis.Image=class{
  naturalWidth=1800;naturalHeight=1200;
  set src(value){if(value){state.decoded++;queueMicrotask(()=>{if(state.failDecode)this.onerror?.();else this.onload?.();});}}
 };
 globalThis.document={createElement(name){
  assert.equal(name,'canvas');
  const canvas={width:0,height:0,getContext:()=>({fillRect(){},drawImage(){}}),toDataURL(type){state.encoded++;if(state.failEncode)throw new Error('Mock encoding failure');return 'data:'+type+';base64,'+'A'.repeat(120);}};
  state.canvases.push(canvas);return canvas;
 }};
 let url=0;t.mock.method(URL,'createObjectURL',()=> 'blob:photo-'+(++url));t.mock.method(URL,'revokeObjectURL',value=>state.revoked.push(value));
 return state;
}
const evidence=label=>({original:'blob:'+label,white:'data:image/png;base64,AAAA',fileName:label+'.jpg',file:new File(['unaltered '+label],label+'.jpg',{type:'image/jpeg'})});
test('two-face analysis is bounded, sequential and reuses cached original JPEG copies',async t=>{
 const state=browser(t),front=evidence('obverse'),back=evidence('reverse');
 const first=await prepareCoinIdentification(front,back),second=await prepareCoinIdentification(front,back);
 assert.deepEqual(first,second);assert.equal(state.decoded,2);assert.equal(state.encoded,2);
 assert.deepEqual(first.numistaImages.map(face=>face.label),['obverse','reverse']);
 for(const face of first.numistaImages){assert.equal(face.mime_type,'image/jpeg');assert.equal(face.width,1024);assert.equal(face.height,683);assert.equal(face.image_data,'A'.repeat(120));}
 assert.ok(first.images.every(url=>url.startsWith('data:image/jpeg;base64,')&&url.length<=800000));
 assert.equal(await identificationPhoto(front),first.images[0]);assert.equal(state.decoded,2);
 assert.ok(state.canvases.every(canvas=>canvas.width===0&&canvas.height===0));
 assert.equal(await front.file.text(),'unaltered obverse');assert.equal(await back.file.text(),'unaltered reverse');
});
test('failed analysis decoding evicts the cache so the same original can retry',async t=>{
 const state=browser(t),photo=evidence('retry');state.failDecode=true;
 await assert.rejects(identificationPhoto(photo),/could not decode/);
 state.failDecode=false;assert.match(await identificationPhoto(photo),/^data:image\/jpeg;base64,/);
 assert.equal(state.decoded,2);assert.equal(state.encoded,1);
});
test('pair export releases its canvas after success and after an encoding error',async t=>{
 const state=browser(t),front=evidence('a'),back=evidence('b');
 assert.match(await combinePhotos(front,back),/^data:image\/png;base64,/);
 assert.equal(state.canvases.length,1);assert.equal(state.canvases[0].width,1);assert.equal(state.canvases[0].height,1);
 state.failEncode=true;await assert.rejects(combinePhotos(front,back),/encoding failure/);
 assert.ok(state.canvases.every(canvas=>canvas.width===1&&canvas.height===1));
});
test('small supported originals keep exact bytes and release the display canvas',async t=>{
 const state=browser(t),file=new File(['original full frame'],'capture.jpg',{type:'image/jpeg'}),photo=await prepareOriginal(file);
 assert.equal(photo.file,file);assert.equal(await photo.file.text(),'original full frame');assert.equal(photo.original,'blob:photo-1');
 assert.match(photo.white,/^data:image\/png;base64,/);assert.ok(state.canvases.every(canvas=>canvas.width===1&&canvas.height===1));
 assert.deepEqual(state.revoked,[]);
});
test('failed original preparation releases its object URL without altering the file',async t=>{
 const state=browser(t),file=new File(['original full frame'],'capture.jpg',{type:'image/jpeg'});state.failEncode=true;
 await assert.rejects(prepareOriginal(file),/encoding failure/);assert.deepEqual(state.revoked,['blob:photo-1']);
 assert.equal(await file.text(),'original full frame');assert.ok(state.canvases.every(canvas=>canvas.width===1&&canvas.height===1));
});
