import { removeCoinBackground, cutoutFromFence } from './frozenCoinEngine';
import { brightMetalFence } from './brightMetalFence';
import { chromaticPaperFence } from './chromaticPaperFence';
import { hasAttachedBackground, HOOVER_STUDIO_VERSION } from './studio';
import type { CoinMaskReady, CoinMaskFallback } from '../../types/localCoinPhoto';
import type { Point } from './frozenCoinEngine';

export type FrozenPreviewMaskResult = (CoinMaskReady & {geometry:{croppedPolygon:Point[];croppedCentroid:Point}}) | CoinMaskFallback;

/** Preview only: mirrors the published frozen-path input/quality checks without
 * modifying the scanner's adapter. Legacy recoveries have no frozen polygon and
 * are intentionally not displayed as a verified frozen-fence animation. */
export function prepareFrozenPreviewRaster(pixels:Uint8ClampedArray,width:number,height:number):FrozenPreviewMaskResult {
 try{
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<64||height<64||width*height>13_000_000||!(pixels instanceof Uint8ClampedArray)||pixels.length!==width*height*4)return {ok:false,reason:'Invalid decoded photograph'};
  let minR=255,minG=255,minB=255,maxR=0,maxG=0,maxB=0;
  for(let i=0;i<pixels.length;i+=4){
   if(pixels[i+3]!==255)return {ok:false,reason:'This test requires an original opaque photograph, not a transparent cutout.'};
   minR=Math.min(minR,pixels[i]);maxR=Math.max(maxR,pixels[i]);
   minG=Math.min(minG,pixels[i+1]);maxG=Math.max(maxG,pixels[i+1]);
   minB=Math.min(minB,pixels[i+2]);maxB=Math.max(maxB,pixels[i+2]);
  }
  if(Math.max(maxR-minR,maxG-minG,maxB-minB)<5)return {ok:false,reason:'No reliable coin outline found. Retake with a contrasting background.'};
  const paperFence=chromaticPaperFence({width,height,data:pixels})??brightMetalFence({width,height,data:pixels});
  const result=paperFence?cutoutFromFence({width,height,data:pixels},paperFence):removeCoinBackground({width,height,data:pixels});
  const bounds=result.originalBounds,image=result.image,bw=bounds.right-bounds.left,bh=bounds.bottom-bounds.top;
  if(bounds.left<=1||bounds.top<=1||bounds.right>=width-2||bounds.bottom>=height-2)return {ok:false,reason:'The outline reaches the photograph edge. Retake with margin for the frozen-fence preview.'};
  if(bw<Math.min(width,height)*0.12||bh<Math.min(width,height)*0.12||image.width<32||image.width!==image.height||image.width>512)return {ok:false,reason:'No reliable coin outline found. Retake with a contrasting background.'};
  let opaque=0;for(let i=3;i<image.data.length;i+=4)if(image.data[i]===255)opaque++;
  if(opaque<image.width*image.height*0.12||opaque>image.width*image.height*0.95)return {ok:false,reason:'Unclear coin outline. Retake with margin around the coin.'};
  if(hasAttachedBackground(result.boundaryPolygon))return {ok:false,reason:'Background may still be attached to the coin. Retake on a matte contrasting surface.'};
  const rawSize=Math.max(bw,bh)+32,scale=Math.min(1,512/rawSize),offset={x:(rawSize-bw)*scale/2,y:(rawSize-bh)*scale/2};
  return {ok:true,pixels:image.data,width:image.width,height:image.height,bounds,offset,warnings:[],version:HOOVER_STUDIO_VERSION,geometry:{croppedPolygon:result.boundaryPolygon,croppedCentroid:result.centroid}};
 }catch(error){return {ok:false,reason:error instanceof Error?error.message:'Pixel Hoover could not establish a protected outline.'};}
}
