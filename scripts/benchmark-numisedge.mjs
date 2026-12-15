import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { loadEngine } from './test/support/numisedge-loader.mjs';
const {engine,fixtures,dispose}=await loadEngine();
const size=Number(process.argv.find(a=>a.startsWith('--size='))?.slice(7)||320),runs=Number(process.argv.find(a=>a.startsWith('--runs='))?.slice(7)||3);
if(!Number.isInteger(size)||size<64||size>768||!Number.isInteger(runs)||runs<1||runs>10)throw new Error('Use --size=64..768 and --runs=1..10.');
const records=[];
try{
 for(const fixture of fixtures.SYNTHETIC_FIXTURES){const {image,truth}=fixtures.syntheticFixture(fixture.id,size),inputSha256=createHash('sha256').update(image.data).digest('hex');
  for(const id of Object.keys(engine.ALGORITHMS)){const parameters=engine.defaults(id);engine.processImage(id,image,parameters);const timings=[];let result;
   for(let run=0;run<runs;run++){result=engine.processImage(id,image,parameters);timings.push(result.processingTimeMs);}
   const metrics=engine.accuracy(result.foregroundMask,truth,size,size,2);records.push({fixture:fixture.id,inputSha256,algorithmId:id,algorithmVersion:result.algorithmVersion,size,parameters,cleanup:false,runs,medianCoreMs:[...timings].sort((a,b)=>a-b)[Math.floor(runs/2)],allCoreTimingsMs:timings,success:result.success,foregroundPixels:result.foregroundPixelCount,statistics:result.statistics,metrics,warnings:result.warnings});
  }
 }
 const report={schema:'numisedge-offline-benchmark-v1',createdAt:new Date().toISOString(),node:process.version,platform:process.platform,arch:process.arch,version:engine.NUMISEDGE_VERSION,note:'Synthetic engine-only measurements. No browser decode, worker transport or PNG timing. One warm-up per fixture/method.',records};
 const destination=process.argv.find(a=>a.startsWith('--output='))?.slice(9)||'numisedge-benchmark.json';writeFileSync(destination,JSON.stringify(report,null,2));console.table(records.map(r=>({fixture:r.fixture,method:r.algorithmId,ms:r.medianCoreMs.toFixed(2),iou:r.metrics.iou.toFixed(4),falsePositive:r.metrics.falsePositive,falseNegative:r.metrics.falseNegative,success:r.success})));console.log('Saved '+destination);
}finally{dispose();}
