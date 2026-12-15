import type { AlgorithmId, Parameters } from '@/lib/numisedge';
import type { LabSource, LabResult, LabWorkerOutput, LabImage } from '@/types/numisedgeLab';
import { rasterPng } from '@/lib/numisedgeInput';
export async function runInWorker(id:AlgorithmId,source:LabSource,parameters:Parameters,cleanup:boolean,tolerance:number,signal:AbortSignal):Promise<LabResult> {
 const worker=new Worker(new URL('./numisedge.worker.ts',import.meta.url),{type:'module'});
 const output=await new Promise<LabWorkerOutput>((resolve,reject)=>{
  const finish=()=>{clearTimeout(timer);signal.removeEventListener('abort',abort);worker.terminate();};
  const abort=()=>{finish();reject(new Error('Experiment cancelled.'));};
  const timer=setTimeout(()=>{finish();reject(new Error('Selected method timed out after 90 seconds; no fallback was run.'));},90000);
  signal.addEventListener('abort',abort,{once:true});worker.onerror=()=>{finish();reject(new Error('NumisEdge worker failed; no fallback was run.'));};worker.onmessageerror=()=>{finish();reject(new Error('Unreadable worker response.'));};
  worker.onmessage=({data}:MessageEvent<{ok:boolean;output:LabWorkerOutput;error:string}>)=>{finish();if(data.ok)resolve(data.output);else reject(new Error(data.error));};
  if(signal.aborted){abort();return;}worker.postMessage({id,original:source.image,processing:source.processing,truth:source.truthVerified?source.truth:undefined,parameters,cleanup,tolerance});
 });
 const start=performance.now(),images:LabImage[]=[];let resultImage:LabImage|undefined,rawOutput:LabImage|undefined;
 try{
  for(const image of output.result.diagnosticImages){if(signal.aborted)throw new Error('Experiment cancelled.');images.push({id:image.id,label:image.label,url:URL.createObjectURL(await rasterPng(image)),width:image.width,height:image.height});}
  if(output.rendered)resultImage={id:'output',label:'Original-resolution transparent PNG',url:URL.createObjectURL(await rasterPng(output.rendered)),width:output.rendered.width,height:output.rendered.height};
  if(output.rawRendered)rawOutput={id:'raw-output',label:'Raw mask, original-resolution PNG',url:URL.createObjectURL(await rasterPng(output.rawRendered)),width:output.rawRendered.width,height:output.rawRendered.height};
  if(signal.aborted)throw new Error('Experiment cancelled.');
  return {result:output.result,images,output:resultImage,rawOutput,accuracy:output.accuracy,sourceAccuracy:output.sourceAccuracy,parameters:{...parameters},cleanup,timings:{decodingMs:source.decodingMs,algorithmMs:output.result.timings.algorithmMs,maskGenerationMs:output.result.timings.maskGenerationMs,projectionMs:output.projectionMs,renderingMs:output.renderingMs,pngMs:performance.now()-start},error:output.error};
 }catch(e){for(const image of [...images,resultImage,rawOutput])if(image)URL.revokeObjectURL(image.url);throw e;}
}
export function releaseResult(result:LabResult):void {for(const image of [...result.images,result.output,result.rawOutput])if(image)URL.revokeObjectURL(image.url);}
