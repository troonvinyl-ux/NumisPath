import { prepareFrozenPreviewRaster, type FrozenPreviewMaskResult } from '../lib/pixelhoover/frozenPreviewStudio';
import type { LocalCoinRequest } from '../types/localCoinPhoto';
export interface CoinWorkerRequest extends LocalCoinRequest {requestId:string}
export interface CoinWorkerResponse {requestId:string;result:FrozenPreviewMaskResult;durationMs:number}
type Scope={onmessage:((event:MessageEvent<CoinWorkerRequest>)=>void)|null;postMessage:(data:CoinWorkerResponse,transfer:Transferable[])=>void};
const scope=globalThis as unknown as Scope;
scope.onmessage=({data})=>{
 const start=performance.now();
 let result:FrozenPreviewMaskResult;
 try{result=prepareFrozenPreviewRaster(data.pixels,data.width,data.height);}
 catch(e){result={ok:false,reason:e instanceof Error?e.message:'Coin processing failed.'};}
 scope.postMessage({requestId:data.requestId,result,durationMs:performance.now()-start},result.ok?[result.pixels.buffer as ArrayBuffer]:[]);
};
