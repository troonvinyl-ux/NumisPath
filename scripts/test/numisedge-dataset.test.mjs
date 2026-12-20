import {build} from 'esbuild';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
const dir=await mkdtemp(join(tmpdir(),'numisedge-dataset-'));
try{
 await build({entryPoints:['src/lib/learningLab/swishDatasetService.ts'],bundle:true,format:'esm',platform:'node',outfile:join(dir,'dataset.mjs'),plugins:[{name:'mock-existing-swish',setup(b){b.onResolve({filter:/^@\/lib\/backend$/},()=>({path:'mock',namespace:'backend'}));b.onLoad({filter:/.*/,namespace:'backend'},()=>({contents:'export async function getBackendAsync(){return globalThis.swishTestBackend}'}));}}]});
 const {approveDatasetPair,sha256}=await import(pathToFileURL(join(dir,'dataset.mjs')));
 const uploads=new Map();let role=true,complete=false,failManifest=false,finalizeCount=0;const id='00000000-0000-4000-8000-000000000001';
 const prefix='numisedge-lab/golden_holdout_set/'+id+'/';
 const paths={original:prefix+'original_rgb.jpg',raw:prefix+'raw_prediction_mask.png',verified:prefix+'ground_truth_mask.png',manifest:prefix+'manifest.json'};
 const original=new File([new Uint8Array([1,2,3,4])],'coin.jpeg',{type:'image/jpeg'});
 const rawPng=new Blob(['raw'],{type:'image/png'}),verifiedPng=new Blob(['verified'],{type:'image/png'});
 const manifest={coin_id:id,operator_id:id,engine_version:'angular-consensus-v3-2.0.0-4d37fa81',status:'verified',is_benchmark_holdout:true,coin_morphology:'irregular',human_correction_diff_percent:2.4};
 globalThis.swishTestBackend={
  auth:{getUser:async()=>({data:{user:{id}},error:null})},
  rpc:async(name,p)=>{
   if(name==='swish_is_platform_owner')return {data:role,error:null};
   if(name==='swish_numisedge_reserve_sample'){
    assert.equal(p.p_approved,true);assert.equal(p.p_sha256,await sha256(original));assert.equal(p.p_holdout,true);
    assert.equal(p.p_raw_sha256,await sha256(rawPng));assert.equal(p.p_verified_sha256,await sha256(verifiedPng));return {data:{manifest,paths,already_verified:complete},error:null};
   }
   if(name==='swish_numisedge_finalize_sample'){assert.equal(uploads.size,4);assert.equal(p.p_approved,true);complete=true;finalizeCount++;return {data:manifest,error:null}}throw Error('unexpected RPC');
  },
  storage:{from:bucket=>{assert.equal(bucket,'item-originals');return {
   upload:async(path,blob,opts)=>{assert.equal(opts.upsert,false);if(path===paths.manifest&&failManifest)return {error:{message:'test failure'}};
    if(uploads.has(path))return {error:{message:'already exists'}};uploads.set(path,blob);return {error:null}},
   download:async path=>uploads.has(path)?{data:uploads.get(path),error:null}:{data:null,error:{message:'not found'}}
  }}}
 };
 const options={original,pair:{rawPng,verifiedPng,stats:{valid:true,diffPercent:2.4},verified:new Uint8Array(64)},operatorId:id,approved:true,engineVersion:manifest.engine_version,holdout:true,morphology:'irregular',width:8,height:8};
 await assert.rejects(()=>approveDatasetPair({...options,approved:false}));assert.equal(uploads.size,0);
 role=false;await assert.rejects(()=>approveDatasetPair(options),/owner access/);assert.equal(uploads.size,0);role=true;
 failManifest=true;await assert.rejects(()=>approveDatasetPair(options),/upload failed/);assert.equal(finalizeCount,0);assert.equal(uploads.size,3);
 failManifest=false;assert.deepEqual(await approveDatasetPair(options),manifest);assert.equal(finalizeCount,1);assert.equal(uploads.size,4);assert.equal(await sha256(uploads.get(paths.original)),await sha256(original));
 assert.deepEqual(await approveDatasetPair(options),manifest);assert.equal(finalizeCount,1);
 console.log('PASS: mock SWISH owner and approval gate, holdout reservation, raw/verified hashes and exact original bytes, failed upload remains pending, safe retry, idempotent finalize.');
}finally{delete globalThis.swishTestBackend;await rm(dir,{recursive:true,force:true})}
