import {build} from 'esbuild';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
const dir=await mkdtemp(join(tmpdir(),'numisedge-local-review-'));
try{
 await build({entryPoints:['src/lib/learningLab/localReviewArchive.ts'],bundle:true,format:'esm',platform:'node',outfile:join(dir,'local.mjs'),plugins:[{name:'no-backend',setup(b){b.onResolve({filter:/^@\/lib\/backend$/},()=>({path:'mock',namespace:'backend'}));b.onLoad({filter:/.*/,namespace:'backend'},()=>({contents:'export async function getBackendAsync(){throw Error("NO BACKEND IN LOCAL REVIEW")}'}))}}]});
 const {buildLocalReviewArchive}=await import(pathToFileURL(join(dir,'local.mjs')));
 const o={original:new File([new Uint8Array([0,1,2,255,4])],'test.jpeg',{type:'image/jpeg'}),pair:{rawPng:new Blob(['raw'],{type:'image/png'}),verifiedPng:new Blob(['new'],{type:'image/png'}),stats:{valid:true,diffPercent:2.4},verified:new Uint8Array(64)},operatorId:'local-test',engineVersion:'angular-consensus-v3-2.0.0-4d37fa81',holdout:true,morphology:'irregular',width:8,height:8,approved:true};
 await assert.rejects(()=>buildLocalReviewArchive({...o,approved:false}));
 const zip=await buildLocalReviewArchive(o);const path=join(dir,'review.zip');await writeFile(path,Buffer.from(await zip.arrayBuffer()));
 const result=spawnSync('python',['-c',`import zipfile,sys,json,hashlib
with zipfile.ZipFile(sys.argv[1]) as z:
 assert z.testzip() is None
 assert z.read("original_rgb.jpg")==bytes([0,1,2,255,4])
 assert z.read("raw_prediction_mask.png")==b"raw"
 assert z.read("ground_truth_mask.png")==b"new"
 m=json.loads(z.read("manifest.json"))
 assert m["status"]=="local_review_only" and m["is_benchmark_holdout"] is True
 assert m["source_sha256"]==hashlib.sha256(z.read("original_rgb.jpg")).hexdigest()
 assert m["raw_mask_sha256"]==hashlib.sha256(z.read("raw_prediction_mask.png")).hexdigest()
 assert m["verified_mask_sha256"]==hashlib.sha256(z.read("ground_truth_mask.png")).hexdigest()
print("PASS: local approval required, ZIP CRCs valid, original and masks byte-exact, no backend calls.")`,path],{encoding:'utf8'});
 assert.equal(result.status,0,result.stderr);console.log(result.stdout.trim());
}finally{await rm(dir,{recursive:true,force:true})}
