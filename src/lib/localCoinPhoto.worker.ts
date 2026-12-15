import { isolateCoin } from './localCoinMask.mjs';
import type { CoinMaskResult } from '@/types/localCoinPhoto';
interface RasterRequest { pixels: Uint8ClampedArray; width:number; height:number }
interface WorkerScope { onmessage: ((event:MessageEvent<RasterRequest>)=>void)|null; postMessage:(result:CoinMaskResult,transfer:Transferable[])=>void }
const scope=globalThis as unknown as WorkerScope;
scope.onmessage=({data})=>{
 try{
  const result=isolateCoin(data.pixels,data.width,data.height);
  scope.postMessage(result,result.ok?[result.pixels.buffer as ArrayBuffer]:[]);
 }catch{scope.postMessage({ok:false,reason:'Local outline algorithm failed.'},[]);}
};
