import {detectCoinFence} from '../lib/pixelhoover/removeCoinBackground';
import {checkDimensions,rasterizeFence,refineMask,maskStats,type Refinement} from '../lib/learningLab/maskEditorEngine';
import {ACTIVE_LAB_ENGINE,isLabEngineVersion} from '../lib/learningLab/engineConfig';
import {encodeMaskPng} from '../lib/learningLab/maskPng';
type Request={kind:'predict';width:number;height:number;data:Uint8ClampedArray;version:string}|{kind:'export';width:number;height:number;raw:Uint8Array;edited:Uint8Array;settings:Refinement};
self.onmessage=async(e:MessageEvent<Request>)=>{
 try{
  const req=e.data;checkDimensions(req.width,req.height);
  if(req.kind==='predict'){
   if(!isLabEngineVersion(req.version)||req.version!==ACTIVE_LAB_ENGINE)throw Error('Engine version is not registered');
   if(req.data.length!==req.width*req.height*4)throw Error('Invalid decoded image');
   for(let i=3;i<req.data.length;i+=4)if(req.data[i]!==255)throw Error('Choose an opaque original photograph, not an already transparent cutout.');
   const f=detectCoinFence({width:req.width,height:req.height,data:req.data});
   const mask=rasterizeFence(f.originalPolygon,req.width,req.height);
   self.postMessage({kind:'prediction',mask,version:req.version},{transfer:[mask.buffer]});
  }else{
   const verified=refineMask(req.edited,req.width,req.height,req.settings),stats=maskStats(req.raw,verified);
   if(!stats.valid)throw Error('Verified mask must contain both foreground and background.');
   const [rawPng,verifiedPng]=await Promise.all([encodeMaskPng(req.raw,req.width,req.height),encodeMaskPng(verified,req.width,req.height)]);
   self.postMessage({kind:'exported',rawPng,verifiedPng,stats,verified},{transfer:[verified.buffer]});
  }
 }catch(e){self.postMessage({kind:'error',message:e instanceof Error?e.message:String(e)});}
};
