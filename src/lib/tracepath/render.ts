import type { TracePoint, TraceRaster } from '@/lib/tracepath/types';
/** Scanline fill of a validated simple polygon at original pixel centres. */
export function perimeterMask(points:TracePoint[],width:number,height:number,analysisWidth:number,analysisHeight:number):Uint8Array {
 if(points.length<3||!points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)))throw new Error('Invalid perimeter for rasterisation.');
 const mapped=points.map(p=>({x:(p.x+.5)*width/analysisWidth-.5,y:(p.y+.5)*height/analysisHeight-.5})),mask=new Uint8Array(width*height);
 const top=Math.max(0,Math.ceil(Math.min(...mapped.map(p=>p.y)))),bottom=Math.min(height-1,Math.floor(Math.max(...mapped.map(p=>p.y))));
 for(let y=top;y<=bottom;y++){const intersections:number[]=[];for(let i=0;i<mapped.length;i++){const a=mapped[i],b=mapped[(i+1)%mapped.length];if((a.y>y)!==(b.y>y))intersections.push(a.x+(y-a.y)*(b.x-a.x)/(b.y-a.y));}intersections.sort((a,b)=>a-b);for(let i=0;i+1<intersections.length;i+=2){const left=Math.max(0,Math.ceil(intersections[i])),right=Math.min(width,Math.ceil(intersections[i+1]));if(right>left)mask.fill(1,y*width+left,y*width+right);}}
 return mask;
}
export function isolate(image:TraceRaster,mask:Uint8Array):TraceRaster {if(mask.length!==image.width*image.height)throw new Error('Mask/source dimensions differ.');const data=image.data.slice();for(let i=0;i<mask.length;i++)if(!mask[i])data[i*4+3]=0;return {width:image.width,height:image.height,data};}
export function maskRaster(mask:Uint8Array,width:number,height:number):TraceRaster {const data=new Uint8ClampedArray(mask.length*4);for(let i=0;i<mask.length;i++){const v=mask[i]?255:0;data.set([v,v,v,255],i*4);}return {width,height,data};}
export function centred(image:TraceRaster,mask:Uint8Array):TraceRaster {
 let left=image.width,right=-1,top=image.height,bottom=-1;for(let i=0;i<mask.length;i++)if(mask[i]){const x=i%image.width,y=Math.floor(i/image.width);left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
 if(right<left)throw new Error('Validated perimeter enclosed no original pixels.');const w=right-left+1,h=bottom-top+1,side=Math.ceil(Math.max(w,h)/.88);if(side*side>32_000_000)throw new Error('Centred output exceeds 32 megapixels. Upload a smaller original.');
 const data=new Uint8ClampedArray(side*side*4),ox=Math.floor((side-w)/2),oy=Math.floor((side-h)/2);
 for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){const i=y*image.width+x;if(!mask[i])continue;data.set(image.data.subarray(i*4,i*4+4),((y-top+oy)*side+x-left+ox)*4);}return {width:side,height:side,data};
}
export function whiteCanvas(image:TraceRaster):TraceRaster {const data=image.data.slice();for(let i=0;i<data.length;i+=4){const alpha=data[i+3]/255;for(let k=0;k<3;k++)data[i+k]=Math.round(data[i+k]*alpha+255*(1-alpha));data[i+3]=255;}return {...image,data};}
export function perimeterOverlay(image:TraceRaster,points:TracePoint[],analysisWidth:number,analysisHeight:number,closed=true,approved=true):TraceRaster {
 const data=image.data.slice(),sx=image.width/analysisWidth,sy=image.height/analysisHeight;
 for(let i=0;i<points.length-1+(closed?1:0);i++){const a=points[i],b=points[(i+1)%points.length],steps=Math.max(1,Math.ceil(Math.hypot((b.x-a.x)*sx,(b.y-a.y)*sy)));for(let j=0;j<=steps;j++){const x=Math.round((a.x+(b.x-a.x)*j/steps+.5)*sx-.5),y=Math.round((a.y+(b.y-a.y)*j/steps+.5)*sy-.5);if(x>=0&&y>=0&&x<image.width&&y<image.height)data.set(approved?[64,246,138,255]:[255,188,82,255],(y*image.width+x)*4);}}return {...image,data};
}
