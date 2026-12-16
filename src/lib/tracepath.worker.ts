/// <reference lib="webworker" />
import { tracePath } from '@/lib/tracepath';
import { makeEvidence } from '@/lib/tracepath/evidence';
import { centred, isolate, maskRaster, perimeterMask, perimeterOverlay, whiteCanvas } from '@/lib/tracepath/render';
import { measureMask } from '@/lib/tracepath/metrics';
import type { TraceArtifact, TracePathRequest, TracePathOutput, TraceRaster, TraceWorkerMessage } from '@/lib/tracepath/types';
const worker=self as unknown as DedicatedWorkerGlobalScope;
const post=(message:TraceWorkerMessage)=>worker.postMessage(message);
async function encode(image:TraceRaster):Promise<Blob>{if(typeof OffscreenCanvas==='undefined')throw new Error('This browser does not support worker PNG canvases. Use a current Safari, Chrome, Edge or Firefox release.');const canvas=new OffscreenCanvas(image.width,image.height),ctx=canvas.getContext('2d');if(!ctx)throw new Error('Worker image canvas unavailable.');const pixels=ctx.createImageData(image.width,image.height);pixels.data.set(image.data);ctx.putImageData(pixels,0,0);const blob=await canvas.convertToBlob({type:'image/png'});canvas.width=canvas.height=1;return blob;}
function visual(values:Float32Array,w:number,h:number,signed=false):TraceRaster {const data=new Uint8ClampedArray(w*h*4);for(let i=0;i<values.length;i++){const v=Math.max(0,Math.min(255,signed?128+values[i]*3:values[i]));data.set([v,v,v,255],i*4);}return {width:w,height:h,data};}
async function run(request:TracePathRequest):Promise<TracePathOutput>{
 if(!Number.isInteger(request.original.width)||!Number.isInteger(request.original.height)||request.original.width<16||request.original.height<16||request.original.width*request.original.height>24_000_000||request.original.data.length!==request.original.width*request.original.height*4)throw new Error('Original photograph must be 16 pixels per side or larger, at most 24 megapixels.');
 if(request.truth&&request.truth.length!==request.original.width*request.original.height)throw new Error('Verified reference dimensions differ from the original photograph.');
 const start=performance.now(),result=tracePath(request,progress=>post({kind:'progress',progress})),artifacts:TraceArtifact[]=[];let renderingTimeMs=0,maskTimeMs=0,pngTimeMs=0;
 const add=async(id:string,label:string,image:TraceRaster)=>{const t=performance.now(),blob=await encode(image);pngTimeMs+=performance.now()-t;artifacts.push({id,label,blob,width:image.width,height:image.height});};
 const atlas=makeEvidence(request.processing);post({kind:'progress',progress:{stage:'Encoding inspectable evidence images'}});
 for(const map of atlas.maps)await add(map.id,map.label,visual(map.values,atlas.width,atlas.height));
 await add('gradient','Local gradient magnitude',visual(atlas.magnitude,atlas.width,atlas.height));await add('gradient-x','Horizontal brightness gradient',visual(atlas.gx,atlas.width,atlas.height,true));await add('gradient-y','Vertical brightness gradient',visual(atlas.gy,atlas.width,atlas.height,true));
 const direction=new Uint8ClampedArray(atlas.width*atlas.height*4);for(let i=0;i<atlas.gx.length;i++){const angle=Math.atan2(atlas.gy[i],atlas.gx[i]),strength=Math.min(1,atlas.magnitude[i]/30);direction.set([128+127*Math.cos(angle)*strength,128+127*Math.sin(angle)*strength,128,255],i*4);}await add('edge-direction','Edge direction (red X, green Y)',{width:atlas.width,height:atlas.height,data:direction});
 {const renderStart=performance.now(),overlay=perimeterOverlay(request.original,result.points,atlas.width,atlas.height,result.validation.closed,result.validation.approved);renderingTimeMs+=performance.now()-renderStart;await add('overlay',result.validation.approved?'Validated perimeter overlay':'Unvalidated perimeter — inspection only',overlay);}
 let accuracy:TracePathOutput['accuracy'];
 if(result.validation.approved){
  post({kind:'progress',progress:{stage:'Rasterising the validated perimeter at original resolution'}});const t=performance.now(),mask=perimeterMask(result.points,request.original.width,request.original.height,atlas.width,atlas.height);maskTimeMs=performance.now()-t;
  if(request.truth)accuracy=measureMask(mask,request.truth,request.original.width,request.original.height);
  await add('mask','Original-resolution black-and-white mask',maskRaster(mask,request.original.width,request.original.height));
  const r=performance.now(),isolated=isolate(request.original,mask);renderingTimeMs+=performance.now()-r;await add('transparent','Original-resolution transparent PNG',isolated);
  const c=performance.now(),square=centred(isolated,mask);renderingTimeMs+=performance.now()-c;await add('centred','Cropped and centred transparent PNG',square);
  const b=performance.now(),white=whiteCanvas(square);renderingTimeMs+=performance.now()-b;await add('white','Centred white-canvas photographic preview',white);
 }
 return {configuration:{options:{...request.options},traceOptions:{...request.traceOptions},guide:request.guide.map(p=>({...p}))},result,artifacts,renderingTimeMs,maskTimeMs,pngTimeMs,totalTimeMs:performance.now()-start+request.decodingMs+(request.mode==='refine'?(request.initialTimeMs??0):0),accuracy,sourceName:request.sourceName,decodingMs:request.decodingMs,originalWidth:request.original.width,originalHeight:request.original.height,processingWidth:atlas.width,processingHeight:atlas.height,referenceVerified:!!request.truth};
}
worker.onmessage=(event:MessageEvent<TracePathRequest>)=>{void run(event.data).then(output=>post({kind:'result',output})).catch((error:unknown)=>post({kind:'error',message:error instanceof Error?error.message:String(error)}));};
