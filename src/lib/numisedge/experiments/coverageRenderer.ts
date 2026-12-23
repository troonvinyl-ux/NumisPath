import type { Raster, RenderedImage } from '@/lib/numisedge/core/types';

export const COVERAGE_RENDERER_VERSION='numisedge-coverage-v1-experimental';
export interface CoverageOptions { padding?:number; maxSide?:number }
/** Offline experiment only: render a supplied binary mask, never detect or alter it.
 * Coverage changes presentation alpha. Every RGB triplet comes from a foreground
 * source pixel; the source raster and mask remain untouched. No production import. */
export function renderCoverageExperiment(image:Raster,mask:Uint8Array,options:CoverageOptions={}):RenderedImage {
 const {width,height,data}=image,padding=options.padding??16,maxSide=options.maxSide??512;
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||width*height>13_000_000||!(data instanceof Uint8ClampedArray)||data.length!==width*height*4)throw new Error('Invalid source raster.');
 if(!(mask instanceof Uint8Array)||mask.length!==width*height)throw new Error('Invalid foreground mask.');
 if(!Number.isInteger(padding)||padding<0||padding>128||!Number.isInteger(maxSide)||maxSide<1||maxSide>1024)throw new Error('Invalid rendering bounds.');
 let left=width,top=height,right=0,bottom=0;
 for(let i=0;i<mask.length;i++){
  if(mask[i]!==0&&mask[i]!==1)throw new Error('Binary foreground mask required.');
  if(!mask[i])continue;const x=i%width,y=Math.floor(i/width);
  left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x+1);bottom=Math.max(bottom,y+1);
 }
 if(left===width)throw new Error('Foreground mask is empty.');
 const rawSide=Math.max(right-left,bottom-top)+padding*2,size=Math.min(rawSide,maxSide),scale=size/rawSide;
 const offsetX=(rawSide-(right-left))/2-left,offsetY=(rawSide-(bottom-top))/2-top;
 const output=new Uint8ClampedArray(size*size*4),samples=4;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  let opacity=0,nearest=-1,distance=Infinity;
  const centerX=(x+.5)/scale-offsetX,centerY=(y+.5)/scale-offsetY;
  for(let sy=0;sy<samples;sy++)for(let sx=0;sx<samples;sx++){
   const px=Math.floor((x+(sx+.5)/samples)/scale-offsetX),py=Math.floor((y+(sy+.5)/samples)/scale-offsetY);
   if(px<0||px>=width||py<0||py>=height)continue;
   const i=py*width+px;if(!mask[i]||!data[i*4+3])continue;
   opacity+=data[i*4+3];const d=(px+.5-centerX)**2+(py+.5-centerY)**2;
   if(d<distance){distance=d;nearest=i;}
  }
  const alpha=Math.round(opacity/(samples*samples));if(nearest<0||alpha===0)continue;
  const from=nearest*4,to=(y*size+x)*4;
  output[to]=data[from];output[to+1]=data[from+1];output[to+2]=data[from+2];output[to+3]=alpha;
 }
 return {width:size,height:size,data:output,sourceBounds:{left,top,right,bottom}};
}
