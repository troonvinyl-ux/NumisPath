import { prepareHooverRaster } from '@/lib/pixelhoover/studio';
import type { CoinMaskResult, LocalCoinRequest } from '@/types/localCoinPhoto';
interface LocalWorkerScope {
 onmessage: ((event:MessageEvent<LocalCoinRequest>)=>void)|null;
 postMessage: (result:CoinMaskResult,transfer:Transferable[])=>void;
}
const scope=globalThis as unknown as LocalWorkerScope;
scope.onmessage=({data})=>{
 const result=prepareHooverRaster(data.pixels,data.width,data.height);
 scope.postMessage(result,result.ok?[result.pixels.buffer as ArrayBuffer]:[]);
};
