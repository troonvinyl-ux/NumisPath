import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const code=ts.transpileModule(readFileSync(new URL('../../src/lib/decodePhotoImage.ts',import.meta.url),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const {decodePhotoImage}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
function browser(t,failure=false){
 const old=Object.getOwnPropertyDescriptor(globalThis,'Image'),revoked=[];
 globalThis.Image=class{naturalWidth=128;naturalHeight=128;set src(value){if(value)queueMicrotask(()=>failure?this.onerror?.():this.onload?.());}};
 t.mock.method(URL,'createObjectURL',()=> 'blob:prepared');t.mock.method(URL,'revokeObjectURL',url=>revoked.push(url));
 t.after(()=>{if(old)Object.defineProperty(globalThis,'Image',old);else delete globalThis.Image;});return revoked;
}
test('DOM PNG decoding works without a bitmap API and owns its URL until release',async t=>{
 const revoked=browser(t),photo=await decodePhotoImage(new Blob(['png'],{type:'image/png'}));
 assert.equal(photo.width,128);assert.equal(photo.height,128);assert.deepEqual(revoked,[]);
 photo.release();photo.release();assert.deepEqual(revoked,['blob:prepared']);
});
test('decode failure releases its URL and provides an actionable failure',async t=>{
 const revoked=browser(t,true);await assert.rejects(decodePhotoImage(new Blob(['bad'])),/could not decode.*Retry saving/);assert.deepEqual(revoked,['blob:prepared']);
});
