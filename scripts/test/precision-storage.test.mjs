import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
// Web checks also run on Node 20, where native TS imports aren't available.
async function load(path){
 const url=new URL(path,import.meta.url);
 if(Number(process.versions.node.split('.')[0])>=24)return import(url.href);
 const ts=await import('typescript'),source=await readFile(url,'utf8');
 const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}});
 return import('data:text/javascript;base64,'+Buffer.from(outputText).toString('base64'));
}
const {precisionError}=await load('../../src/lib/precisionError.ts');
const {archiveNumisEdgeOriginal,numisEdgeDigest}=await load('../../src/swish/lib/numisEdgeOriginal.ts');
const bytes=Uint8Array.of(137,80,78,71,13,10,26,10,1,2,3),blob=new Blob([bytes],{type:'image/png'}),url=URL.createObjectURL(blob),scope={userId:'user',tenantId:'tenant'},hash=await numisEdgeDigest(blob);
const signal=AbortSignal.timeout(10000),check=async()=>{};
test('verified duplicate does not attempt a denied insert',async()=>{
 const client={storage:{from:(bucket)=>{assert.equal(bucket,'swish-edge-originals');return {download:async(path)=>{assert.equal(path,'user/tenant/'+hash+'.png');return {data:blob,error:null}},upload:()=>assert.fail('must reuse verified archive')};}}};
 assert.equal((await archiveNumisEdgeOriginal(client,scope,url,signal,check)).sourceHash,hash);
});
test('new original is immutable and confirmed by readback',async()=>{
 let uploads=0,reads=0;const client={storage:{from:()=>({download:async()=>++reads===1?{data:null,error:{message:'missing'}}:{data:blob,error:null},upload:async(path,b,options)=>{uploads++;assert.equal(path,'user/tenant/'+hash+'.png');assert.equal(options.upsert,false);assert.equal(await numisEdgeDigest(b),hash);return {error:null};}})}};
 await archiveNumisEdgeOriginal(client,scope,url,signal,check);assert.equal(uploads,1);assert.equal(reads,2);
});
test('RLS failure is understandable and never treated as a saved photo',async()=>{
 const raw='42501: new row violates row-level security policy for table objects';
 const client={storage:{from:()=>({download:async()=>({error:{message:'missing'}}),upload:async()=>({error:{message:raw}})})}};
 await assert.rejects(archiveNumisEdgeOriginal(client,scope,url,signal,check),/Photo storage permission denied/);
 const error=await precisionError({message:'Edge request failed',context:new Response(JSON.stringify({error:raw}))},'fallback');
 assert.match(error.message,/Original|original/);assert.doesNotMatch(error.message,/42501|objects/);
});
