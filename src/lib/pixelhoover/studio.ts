import { detectHooverCoin } from '@/lib/pixelhoover/detect';
import { centreHoover } from '@/lib/pixelhoover/render';
import { PIXEL_HOOVER_VERSION } from '@/lib/pixelhoover/types';
import { removeCoinBackground } from '@/lib/pixelhoover/removeCoinBackground';
import type { CoinMaskResult } from '@/types/localCoinPhoto';

// Frozen automatic scanner benchmark; the interactive robot lab remains unchanged.
export const HOOVER_STUDIO_VERSION='pixel-hoover-quad-1.9.0';
export function prepareHooverRaster(pixels:Uint8ClampedArray,width:number,height:number):CoinMaskResult {
 try {
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<64||height<64||width*height>13_000_000||!(pixels instanceof Uint8ClampedArray)||pixels.length!==width*height*4)return {ok:false,reason:'Invalid decoded photograph'};
  // Do not turn already-transparent source pixels opaque.
  for(let i=3;i<pixels.length;i+=4)if(pixels[i]!==255)return prepareLegacyFrameRaster(pixels,width,height);
  const result=removeCoinBackground({width,height,data:pixels});
  const bounds=result.originalBounds, image=result.image;
  const bw=bounds.right-bounds.left,bh=bounds.bottom-bounds.top;
  // The proven legacy frame-shadow recovery is retained only for exceptional
  // frame-contact cases; a genuinely clipped coin must still request a retake.
  if(bounds.left<=1||bounds.top<=1||bounds.right>=width-2||bounds.bottom>=height-2)return prepareLegacyFrameRaster(pixels,width,height);
  if(bw<Math.min(width,height)*0.12||bh<Math.min(width,height)*0.12||image.width<32||image.width!==image.height||image.width>512)return {ok:false,reason:'No reliable coin outline found. Retake with a contrasting background.'};
  let opaque=0;for(let i=3;i<image.data.length;i+=4)if(image.data[i]===255)opaque++;
  if(opaque<image.width*image.height*0.12||opaque>image.width*image.height*0.95)return {ok:false,reason:'Unclear coin outline. Retake with margin around the coin.'};
  const rawSize=Math.max(bw,bh)+32, scale=Math.min(1,512/rawSize);
  const offset={x:(rawSize-bw)*scale/2,y:(rawSize-bh)*scale/2};
  return {ok:true,pixels:image.data,width:image.width,height:image.height,bounds,offset,warnings:[],version:HOOVER_STUDIO_VERSION};
 }catch(error){return {ok:false,reason:error instanceof Error?error.message:'Pixel Hoover could not establish a protected outline.'};}
}

function prepareLegacyFrameRaster(pixels:Uint8ClampedArray,width:number,height:number):CoinMaskResult {
 try{
  if(!(pixels instanceof Uint8ClampedArray)||pixels.length!==width*height*4)return {ok:false,reason:'Invalid decoded photograph'};
  const prepared=detectHooverCoin({width,height,data:pixels},true,true);
  const d=prepared.detection;
  // Do not make a fabricated or potentially clipped coin the default
  // catalogue image. Keep the source available for inspection and retake.
  if(d.edgeContacts?.length)return {ok:false,reason:'Detected outline touches the photograph edge. Retake with margin around the coin.'};
  const centred=centreHoover(prepared.image);
  const bounds=d.bounds,offset={x:Math.floor((centred.width-(bounds.right-bounds.left))/2),y:Math.floor((centred.height-(bounds.bottom-bounds.top))/2)};
  return {ok:true,pixels:centred.data,width:centred.width,height:centred.height,bounds,offset,warnings:d.warnings,version:PIXEL_HOOVER_VERSION};
 }catch(error){return {ok:false,reason:error instanceof Error?error.message:'Pixel Hoover could not establish a protected outline.'};}
}
