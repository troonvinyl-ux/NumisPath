import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const compiled=ts.transpileModule(readFileSync(new URL('../../src/lib/photography.ts',import.meta.url),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const {prepareCoinIdentification,ANALYSIS_IMAGE_LIMIT}=await import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'));

function fixture(t,encode){
 const originalImage=globalThis.Image,originalDocument=globalThis.document;
 const events=[],canvases=[];
 globalThis.Image=class{
  naturalWidth=2048;naturalHeight=1536;
  set src(value){events.push(value);queueMicrotask(()=>this.onload?.());}
 };
 globalThis.document={createElement(tag){
  assert.equal(tag,'canvas');
  const canvas={width:0,height:0,getContext(){return {fillRect(){},drawImage(){}};},toDataURL(type,quality){assert.equal(type,'image/jpeg');return encode(this.width,this.height,quality);}};canvases.push(canvas);return canvas;
 }};
 t.after(()=>{globalThis.Image=originalImage;globalThis.document=originalDocument;});
 const face=name=>({original:'blob:'+name,white:'unused',fileName:name,file:new File(['original'],name,{type:'image/jpeg'})});
 return {front:face('front'),back:face('back'),events,canvases};
}
test('matches SWISH dimensions and JPEG quality, sends both original faces, caches analysis',async t=>{
 const calls=[],f=fixture(t,(w,h,q)=>{calls.push([w,h,q]);return 'data:image/jpeg;base64,AAAA';});
 const data=await prepareCoinIdentification(f.front,f.back);
 assert.deepEqual(calls,[[1024,768,0.65],[1024,768,0.65]]);
 assert.deepEqual(f.events,['blob:front','blob:back']);
 assert.deepEqual(data.numistaImages.map(x=>[x.label,x.width,x.height,x.image_data]),[['obverse',1024,768,'AAAA'],['reverse',1024,768,'AAAA']]);
 assert.deepEqual(data.images,['data:image/jpeg;base64,AAAA','data:image/jpeg;base64,AAAA']);
 assert.ok(f.canvases.every(c=>c.width===0&&c.height===0));
 await prepareCoinIdentification(f.front,f.back);
 assert.equal(calls.length,2);
 assert.equal(await f.front.file.text(),'original');
});
test('reduces oversized analysis copies below the backend limit',async t=>{
 const calls=[],f=fixture(t,(w,h,q)=>{calls.push(q);return 'data:image/jpeg;base64,'+'A'.repeat(q===0.65?ANALYSIS_IMAGE_LIMIT:4);});
 const result=await prepareCoinIdentification(f.front,f.back);
 assert.deepEqual(calls,[0.65,0.55,0.65,0.55]);
 assert.ok(result.images.every(x=>x.length<=ANALYSIS_IMAGE_LIMIT));
});
test('does not submit oversized or invalid copies and allows retry',async t=>{
 let valid=false;const f=fixture(t,()=>valid?'data:image/jpeg;base64,AAAA':'data:,');
 await assert.rejects(prepareCoinIdentification(f.front,f.back),/safe upload limit/);
 valid=true;
 assert.equal((await prepareCoinIdentification(f.front,f.back)).images.length,2);
});
