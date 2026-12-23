import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const source=readFileSync(new URL('../../src/lib/photoSaveQueue.ts',import.meta.url),'utf8');
const code=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const {serializePhotoSave}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r;});return {promise,resolve};};
test('same-item obverse and reverse saves cannot read stale shared metadata concurrently',async()=>{
 const gate=deferred(),order=[],metadata={};
 const front=serializePhotoSave('tenant:pair',async()=>{order.push('front:start');await gate.promise;metadata.obverse=true;order.push('front:finish');});
 const back=serializePhotoSave('tenant:pair',async()=>{assert.equal(metadata.obverse,true);order.push('back:start');metadata.reverse=true;});
 await Promise.resolve();assert.deepEqual(order,['front:start']);gate.resolve();await Promise.all([front,back]);
 assert.deepEqual(metadata,{obverse:true,reverse:true});assert.deepEqual(order,['front:start','front:finish','back:start']);
});
test('a failed save releases the next side and other items never wait for this item',async()=>{
 const gate=deferred(),started=[];
 const first=serializePhotoSave('tenant:failed',async()=>{await gate.promise;throw new Error('Upload failed');});
 const rejection=assert.rejects(first,/Upload failed/);
 const retry=serializePhotoSave('tenant:failed',async()=>{started.push('retry');return 2;});
 assert.equal(await serializePhotoSave('tenant:other',async()=>3),3);assert.deepEqual(started,[]);
 gate.resolve();await rejection;assert.equal(await retry,2);assert.deepEqual(started,['retry']);
 assert.equal(await serializePhotoSave('tenant:failed',async()=>4),4);
});
