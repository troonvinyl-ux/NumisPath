import { isolateCoin } from './localCoinMask.mjs';
self.onmessage=(event:MessageEvent<{pixels:Uint8ClampedArray;width:number;height:number}>)=>{
 try{const {pixels,width,height}=event.data,result=isolateCoin(pixels,width,height);
 if(result.ok)self.postMessage(result,{transfer:[result.pixels.buffer as ArrayBuffer]});else self.postMessage(result);
 }catch{self.postMessage({ok:false,reason:'Local outline processing failed.'});}
};
