import { detectHooverCoin } from '@/lib/pixelhoover/detect';
import { centreHoover } from '@/lib/pixelhoover/render';
import { PIXEL_HOOVER_VERSION } from '@/lib/pixelhoover/types';
import type { CoinMaskResult } from '@/types/localCoinPhoto';
export const HOOVER_STUDIO_VERSION=PIXEL_HOOVER_VERSION;
/** Same immutable protected perimeter as the interactive Pixel Hoover. The
 * four-robot dust animation is a visualization only and is not needed to
 * produce the exact same transparent mask. No AI or paid photo calls. */
export function prepareHooverRaster(pixels:Uint8ClampedArray,width:number,height:number):CoinMaskResult {
 try{
  if(!(pixels instanceof Uint8ClampedArray)||pixels.length!==width*height*4)return {ok:false,reason:'Invalid decoded photograph'};
  const prepared=detectHooverCoin({width,height,data:pixels},true,true);
  const d=prepared.detection;
  // Do not make a fabricated or potentially clipped coin the default
  // catalogue image. Keep the source available for inspection and retake.
  if(d.edgeContacts?.length)return {ok:false,reason:'Detected outline touches the photograph edge. Retake with margin around the coin.'};
  const centred=centreHoover(prepared.image);
  const bounds=d.bounds,offset={x:Math.floor((centred.width-(bounds.right-bounds.left))/2),y:Math.floor((centred.height-(bounds.bottom-bounds.top))/2)};
  return {ok:true,pixels:centred.data,width:centred.width,height:centred.height,bounds,offset,warnings:d.warnings,version:HOOVER_STUDIO_VERSION};
 }catch(error){return {ok:false,reason:error instanceof Error?error.message:'Pixel Hoover could not establish a protected outline.'};}
}
