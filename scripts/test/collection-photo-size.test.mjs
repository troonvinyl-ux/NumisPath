import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
const compiled=ts.transpileModule(read('src/lib/photography.ts'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const {prepareOriginal,isCollectionPhotoCopy}=await import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'));
const MB=1024*1024;
function browser(t,{width=4032,height=3024,outputs=[4*MB]}={}){
 const oldImage=globalThis.Image,oldDoc=globalThis.document;
 const encodes=[],draws=[],revoked=[],created=[];let n=0;
 globalThis.Image=class{naturalWidth=width;naturalHeight=height;set src(v){queueMicrotask(()=>this.onload?.());}};
 globalThis.document={createElement:()=>{const canvas={width:1,height:1,getContext:()=>({fillRect(){},drawImage(image,x,y,w,h){draws.push([x,y,w,h]);}}),toDataURL:()=> 'data:image/png;base64,AAAA',toBlob(cb,type,quality){encodes.push([canvas.width,canvas.height,type,quality]);cb(new Blob([new Uint8Array(outputs.shift()??4*MB)],{type}));}};return canvas;}};
 t.mock.method(URL,'createObjectURL',file=>{created.push(file);return 'blob:fixture-'+(++n);});
 t.mock.method(URL,'revokeObjectURL',url=>revoked.push(url));
 t.after(()=>{globalThis.Image=oldImage;globalThis.document=oldDoc;});
 return {encodes,draws,revoked,created};
}
test('small collection original remains the exact File',async t=>{
 const state=browser(t),file=new File(['original'],'coin.jpg',{type:'image/jpeg'}),p=await prepareOriginal(file);
 assert.equal(p.file,file);assert.equal(p.original,'blob:fixture-1');assert.equal(state.encodes.length,0);assert.equal(isCollectionPhotoCopy(p.file),false);
});
test('6 MB iPhone capture is retained as a full-frame JPEG under 5 MB',async t=>{
 const state=browser(t,{outputs:[6*MB,4*MB]}),file=new File([new Uint8Array(6*MB)],'coin.png',{type:'image/png'}),p=await prepareOriginal(file);
 assert.equal(file.size,6*MB);assert.equal(p.file.type,'image/jpeg');assert.equal(p.file.size,4*MB);assert.equal(p.original,'blob:fixture-2');
 assert.equal(isCollectionPhotoCopy(p.file),true);assert.equal(state.created[1],p.file);assert.deepEqual(state.revoked,['blob:fixture-1']);
 assert.deepEqual(state.encodes,[[4032,3024,'image/jpeg',.94],[4032,3024,'image/jpeg',.9]]);
 assert.deepEqual(state.draws[0],[0,0,4032,3024]);
});
test('large dimensions are reduced without stretching even if source is below byte limit',async t=>{
 const state=browser(t,{width:6000,height:4000}),p=await prepareOriginal(new File(['jpeg'],'large.jpg',{type:'image/jpeg'}));
 const [w,h]=state.encodes[0];assert.ok(w*h<=13_000_000);assert.ok(Math.abs(w/h-1.5)<.002);assert.ok(p.file.size<=5*MB);
});
test('oversize capture accepted by scanner and normalized face is used by batch cutout and save',()=>{
 const scan=read('src/components/features/NumisSharedScan.tsx'),batch=read('src/pages/BatchGallery.tsx');
 assert.doesNotMatch(scan,/file.size>5\*1024\*1024/);assert.match(scan,/prepareOriginal\(file\)/);
 assert.match(batch,/prepareLocalCoin\(photo.file,abort.signal\)/);assert.match(batch,/faces:evidence.map\(photo=>photo.file\)/);
});
