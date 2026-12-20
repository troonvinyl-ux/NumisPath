import { approximateContour, centralComponent, externalContour } from '@/lib/pixelhoover/contours';
import { closeMask } from '@/lib/pixelhoover/morphology';
import { polygonCentroid } from '@/lib/pixelhoover/polygon';
import type { RawImageBuffer, Point } from '@/lib/pixelhoover/removeCoinBackground';

type Fence = {originalPolygon:Point[];originalCentroid:Point;candidateCount:number};
const quantile=(values:number[],q:number)=>values.sort((a,b)=>a-b)[Math.floor((values.length-1)*q)];
/**
 * Narrow, shape-agnostic paper-shadow recovery.
 * Normalised blue/red chromaticity is insensitive to a neutral cast shadow;
 * use it only when the surrounding paper is demonstrably warm and the coin
 * centre is demonstrably cool. No fitted circle, invented radius, RGB editing
 * or blanket erosion. Other photographs use the frozen engine unchanged.
 */
export function chromaticPaperFence(original:RawImageBuffer):Fence|undefined {
 const {width:ow,height:oh,data}=original;
 if(ow<64||oh<64||data.length!==ow*oh*4)return;
 const scale=Math.min(1,768/Math.max(ow,oh)),w=Math.round(ow*scale),h=Math.round(oh*scale);
 const sx=ow/w,sy=oh/h,n=w*h;
 const index=(x:number,y:number)=>(Math.min(oh-1,Math.floor((y+.5)*sy))*ow+Math.min(ow-1,Math.floor((x+.5)*sx)))*4;
 const score=(i:number)=>(data[i+2]-data[i])/Math.max(48,data[i]+data[i+1]+data[i+2]);
 const borders:number[]=[],centres:number[]=[];
 const band=Math.max(2,Math.floor(Math.min(w,h)*.035));
 // Cheap colour gate: ordinary photos never enter the full-resolution
 // recovery analysis, and continue to use the proven frozen method.
 for(let y=0;y<h;y+=3)for(let x=0;x<w;x+=3){
  if(x<band||x>=w-band||y<band||y>=h-band)borders.push(score(index(x,y)));
  if(Math.abs(x-w/2)<w*.12&&Math.abs(y-h/2)<h*.12)centres.push(score(index(x,y)));
 }
 if(!borders.length||!centres.length)return;
 const bg=quantile(borders,.5),bg90=quantile(borders,.90),fg=quantile(centres,.5),fg20=quantile(centres,.20);
 if(bg>-.023||bg90>.012||fg<.075||fg20<.035||fg-bg<.13)return;
 const chroma=new Float32Array(n),lum=new Float32Array(n);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const p=y*w+x,i=index(x,y);
  if(data[i+3]!==255)return;
  chroma[p]=score(i);lum[p]=(data[i]+data[i+1]+data[i+2])/3;
 }
 // A conservative transition between cool metal and warm/neutral shaded paper.
 // Smooth the score over three pixels, not the RGB or the finished coin.
 const threshold=Math.max(-.012,Math.min(.012,bg90-.008));
 const raw=new Uint8Array(n);
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
  const p=y*w+x,c=(chroma[p]*4+chroma[p-1]+chroma[p+1]+chroma[p-w]+chroma[p+w])/8;
  if(c>threshold && (lum[p]<170||c>.025))raw[p]=1;
 }
 try {
  const selected=centralComponent(closeMask(raw,w,h),w,h);
  const mask=selected.mask;
  let left=w,right=-1,top=h,bottom=-1,area=0,strong=0;
  for(let p=0;p<n;p++)if(mask[p]){
   const x=p%w,y=Math.floor(p/w);
   left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
   area++;if(chroma[p]>.035)strong++;
  }
  // Insist on an isolated, substantial, colour-supported object with real
  // margins: never return a clipped or nearly blank photo as successful.
  if(left<2||top<2||right>=w-2||bottom>=h-2||area<n*.06||area>n*.78||
   right-left<Math.min(w,h)*.12||bottom-top<Math.min(w,h)*.12||
   strong<area*.65||selected.candidates>1)return;
  const outline=approximateContour(externalContour(mask,w,h),.65);
  const polygon=outline.map(p=>({x:p.x*sx,y:p.y*sy}));
  return {originalPolygon:polygon,originalCentroid:polygonCentroid(polygon),candidateCount:0};
 }catch{return;}
}
