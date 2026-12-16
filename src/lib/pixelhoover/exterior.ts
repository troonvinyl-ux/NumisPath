import type { HooverOptions, HooverRaster } from '@/lib/pixelhoover/types';
/** Original Pixel Hoover HSV rule. No hue classifier or segmentation substitute. */
export function rgbToHsv(r:number,g:number,b:number):{s:number;v:number}{const max=Math.max(r,g,b),min=Math.min(r,g,b);return {s:max===0?0:(max-min)/max*100,v:max/255*100};}
export interface ExteriorGate { cells:Uint8Array; eligible:number; protectedInterior:number; opaque:number }
/** Connectivity is a safety gate only. This function NEVER removes a pixel. Four-neighbour connectivity preserves enclosed inscriptions. */
export function exteriorGate(image:HooverRaster,options:HooverOptions):ExteriorGate{
 const {width:w,height:h,data}=image,n=w*h,cells=new Uint8Array(n),queue=new Int32Array(n);let tail=0,head=0,eligible=0,candidates=0,opaque=0;
 for(let p=0;p<n;p++){const i=p*4,alpha=data[i+3],{s,v}=rgbToHsv(data[i],data[i+1],data[i+2]);if(alpha)opaque++;if(!alpha||(s>=options.saturation&&v>=options.brightness)){cells[p]=1;if(alpha)candidates++;}}
 const add=(p:number)=>{if(cells[p]!==1)return;cells[p]=2;queue[tail++]=p;if(data[p*4+3])eligible++;};
 for(let x=0;x<w;x++){add(x);add((h-1)*w+x);}for(let y=0;y<h;y++){add(y*w);add(y*w+w-1);}
 while(head<tail){const p=queue[head++],x=p%w,y=Math.floor(p/w);if(x>0)add(p-1);if(x+1<w)add(p+1);if(y>0)add(p-w);if(y+1<h)add(p+w);}
 return {cells,eligible,protectedInterior:candidates-eligible,opaque};
}
