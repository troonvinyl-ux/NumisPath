export const LOCAL_COIN_VERSION: string;
export type MaskResult={ok:false;reason:string}|{ok:true;pixels:Uint8ClampedArray;width:number;height:number;bounds:{left:number;top:number;right:number;bottom:number};offset:{x:number;y:number}};
export function isolateCoin(rgba:Uint8ClampedArray,w:number,h:number):MaskResult;
