import { processImage, projectMask, render, accuracy } from '@/lib/numisedge';
import { binary } from '@/lib/numisedge/core/image-data';
import type { LabRequest, LabWorkerOutput } from '@/types/numisedgeLab';
/** Experiment worker only. No production adapter, network, authentication or fallback. */
self.onmessage=({data}:MessageEvent<LabRequest>)=>{
 try{
  const result=processImage(data.id,data.processing,data.parameters,data.cleanup),projectionStart=performance.now();
  const projected=projectMask(result.foregroundMask,result.imageWidth,result.imageHeight,data.original.width,data.original.height);
  const rawProjected=data.cleanup?projectMask(result.rawForegroundMask,result.imageWidth,result.imageHeight,data.original.width,data.original.height):projected;
  const projectionMs=performance.now()-projectionStart,renderStart=performance.now();let rendered=null,rawRendered=null,error:string|undefined;
  try{rendered=render(data.original,projected);if(data.cleanup)rawRendered=render(data.original,rawProjected);}
  catch(e){error='PNG raster rendering failed: '+(e instanceof Error?e.message:String(e));}
  const renderingMs=performance.now()-renderStart;
  let measured,sourceAccuracy;
  if(data.truth){const normalisedTruth=projectMask(data.truth,data.original.width,data.original.height,result.imageWidth,result.imageHeight);measured=accuracy(result.foregroundMask,normalisedTruth,result.imageWidth,result.imageHeight,data.tolerance);
   const differences=new Uint8ClampedArray(data.processing.data.length);for(let i=0;i<normalisedTruth.length;i++){const a=result.foregroundMask[i],t=normalisedTruth[i];differences.set(a&&!t?[0,210,255,255]:!a&&t?[255,65,65,255]:[30,38,45,255],i*4);}result.diagnosticImages.push(binary(data.processing,normalisedTruth,'truth','Verified truth at processing resolution'),{id:'errors',label:'Truth errors: red = removed coin; cyan = retained background',width:result.imageWidth,height:result.imageHeight,data:differences});
   sourceAccuracy=accuracy(projected,data.truth,data.original.width,data.original.height,Math.max(1,Math.round(data.tolerance*Math.max(data.original.width/result.imageWidth,data.original.height/result.imageHeight))));}
  const output:LabWorkerOutput={result,rendered,rawRendered,accuracy:measured,sourceAccuracy,projectionMs,renderingMs,error};self.postMessage({ok:true,output});
 }catch(e){self.postMessage({ok:false,error:e instanceof Error?e.message:String(e)});}
};
