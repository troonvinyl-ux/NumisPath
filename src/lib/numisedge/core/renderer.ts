import type { Raster, RenderedImage } from './types';
import { bounds } from './mask';
/** Nearest-cell mask projection; the photograph is never resized or redrawn. */
export function projectMask(mask:Uint8Array,w:number,h:number,originalWidth:number,originalHeight:number):Uint8Array {
 const out=new Uint8Array(originalWidth*originalHeight);for(let y=0;y<originalHeight;y++)for(let x=0;x<originalWidth;x++)out[y*originalWidth+x]=mask[Math.min(h-1,Math.floor((y+.5)*h/originalHeight))*w+Math.min(w-1,Math.floor((x+.5)*w/originalWidth))];return out;
}
export function render(image:Raster,mask:Uint8Array,occupation=.88):RenderedImage|null {
 if(mask.length!==image.width*image.height)throw new Error('Render mask dimensions do not match source.');
 const box=bounds(mask,image.width,image.height);if(!box)return null;
 const bw=box.right-box.left+1,bh=box.bottom-box.top+1,side=Math.ceil(Math.max(bw,bh)/Math.max(.5,Math.min(.95,occupation)));
 if(side*side>32_000_000)throw new Error('Result exceeds safe browser canvas size; reduce original photograph dimensions.');
 const data=new Uint8ClampedArray(side*side*4),ox=Math.floor((side-bw)/2),oy=Math.floor((side-bh)/2);
 for(let y=box.top;y<=box.bottom;y++)for(let x=box.left;x<=box.right;x++){
  const src=y*image.width+x;if(!mask[src])continue;const dst=((y-box.top+oy)*side+x-box.left+ox)*4;
  data[dst]=image.data[src*4];data[dst+1]=image.data[src*4+1];data[dst+2]=image.data[src*4+2];data[dst+3]=255;
 }return {width:side,height:side,data,sourceBounds:box};
}
