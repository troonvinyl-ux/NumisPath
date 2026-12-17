import { rgbLab, type LabColour } from '@/lib/pixelhoover/lab';
import { insidePolygon, polygonMask, simplePolygon } from '@/lib/pixelhoover/polygon';
import type { HooverPoint, HooverRaster } from '@/lib/pixelhoover/types';

export interface RimSnap { outline:HooverPoint[]; snappedPixels:number; snappedVertices:number }
const SPACING=3.5, OUTSIDE=6, INWARD=28, MIN_SHIFT=4;
const distance=(a:LabColour,b:LabColour)=>Math.hypot(a.l-b.l,a.a-b.a,a.b-b.b);

/** Add regularly spaced samples without deleting original flan corners. Inserting
 * points on existing segments leaves a flush edge geometrically identical. */
function resample(points:HooverPoint[]):HooverPoint[]{
 const out:HooverPoint[]=[];
 for(let i=0;i<points.length;i++){
  const a=points[i],b=points[(i+1)%points.length],length=Math.hypot(b.x-a.x,b.y-a.y);
  if(length<1e-6)continue;
  const parts=Math.max(1,Math.ceil(length/SPACING));
  for(let k=0;k<parts;k++){const t=k/parts;out.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});}
 }
 return out;
}

/** Asymmetric, inward-only final pass for a confidently warm paper background.
 * A ray must cross a continuous background-like strip before a sustained LAB
 * edge. The first supported transition wins; interior relief is not searched.
 * Unsupported rays, clean edges, clipped contours and ambiguous metal are vetoes. */
export function snapRimToEdge(
 image:HooverRaster,w:number,h:number,outline:HooverPoint[],centroid:HooverPoint,background:LabColour
):RimSnap|undefined {
 if(w<64||h<64||outline.length<3||!insidePolygon(centroid,outline))return;
 // Narrowly target tan/beige halo; do not change successful neutral/dark,
 // vivid-substrate or ambiguous copper/patina cases.
 if(background.l<40||background.b<7||background.b>45||Math.abs(background.a)>25)return;
 if(outline.some(p=>p.x<2||p.y<2||p.x>w-2||p.y>h-2))return;
 const points=resample(outline),n=points.length;
 if(n<12)return;
 const mask=polygonMask(outline,w,h),sx=image.width/w,sy=image.height/h;
 const sample=(x:number,y:number):LabColour|undefined=>{
  if(x<0||y<0||x>=w||y>=h)return;
  const ix=Math.min(image.width-1,Math.floor(x*sx)),iy=Math.min(image.height-1,Math.floor(y*sy)),p=(iy*image.width+ix)*4;
  if(image.data[p+3]!==255)return;
  return rgbLab(image.data[p],image.data[p+1],image.data[p+2]);
 };
 const paper=(c:LabColour)=>distance(c,background)<=19&&Math.hypot(c.a-background.a,c.b-background.b)<=9&&Math.abs(c.l-background.l)<=19;
 const radii=new Float64Array(n),moves=new Float64Array(n),ux=new Float64Array(n),uy=new Float64Array(n);
 for(let i=0;i<n;i++){
  const p=points[i],r=radii[i]=Math.hypot(p.x-centroid.x,p.y-centroid.y);
  if(r<35)continue;
  const dx=ux[i]=(centroid.x-p.x)/r,dy=uy[i]=(centroid.y-p.y)/r;
  const at=(d:number)=>sample(p.x+dx*d,p.y+dy*d);
  // Half-pixel sampling keeps the outermost supported metal pixel safe.
  const samples=new Map<number,LabColour>();let valid=true;
  for(let s=-2*(OUTSIDE+2);s<=2*(INWARD+3);s++){
   const c=at(s/2);if(!c){valid=false;break;}samples.set(s,c);
  }
  if(!valid)continue;
  let crossing=-1;
  for(let s=-2*OUTSIDE;s<=2*INWARD;s++){
   const c=samples.get(s)!;
   // Stop at the FIRST material that is not confidently paper. Do not
   // skip a genuine bright/patinated rim to chase a deeper gradient.
   if(!paper(c)){crossing=s;break;}
  }
  if(crossing<2*MIN_SHIFT||crossing>2*INWARD)continue;
  const d=crossing/2;
  // A clean visible edge must not be moved. All removed samples must lie
  // inside the original perimeter; crossing a notch is ambiguous.
  let strip=true;
  for(let t=1;t<d-.5;t+=.5){
   const x=Math.floor(p.x+dx*t),y=Math.floor(p.y+dy*t);
   if(x<0||y<0||x>=w||y>=h||!mask[y*w+x]||!paper(samples.get(Math.round(t*2))!)){strip=false;break;}
  }
  if(!strip)continue;
  // Look for the maximum 4px LAB jump around the first transition, with
  // persistent new colour inward and actual background outward.
  let peak=0,peakAt=d;
  for(let s=crossing-2;s<=crossing+2;s++){
   const a=samples.get(s-4),b=samples.get(s+4);
   if(!a||!b||!paper(a)||paper(b))continue;
   const leap=distance(a,b);
   if(leap>peak){peak=leap;peakAt=s/2;}
  }
  const inner=samples.get(crossing+4),inner2=samples.get(crossing+6),outer=samples.get(crossing-4);
  if(!inner||!inner2||!outer||paper(inner)||paper(inner2)||!paper(outer)||
     peak<15||inner.b>background.b-5||inner2.b>background.b-5||distance(inner,background)<distance(outer,background)+10||
     distance(inner2,background)<distance(outer,background)+8)continue;
  // Stay on the paper side of BOTH the first transition and supported peak.
  moves[i]=Math.max(0,Math.min(d-1,peakAt-.75));
 }
 // Support must cover an arc on BOTH sides, not an isolated highlight/ink
 // feature. Preserve every unsupported vertex and original flan corner.
 const approved=moves.slice();
 for(let i=0;i<n;i++){
  if(moves[i]<MIN_SHIFT-1){approved[i]=0;continue;}
  for(const direction of [-1,1]){
   let travelled=0,previous=i,j=i;
   for(let k=0;k<n-1&&travelled<5;k++){
    j=(j+direction+n)%n;
    if(moves[j]<MIN_SHIFT-1||Math.abs(moves[j]-moves[i])>8)break;
    travelled+=Math.hypot(points[j].x-points[previous].x,points[j].y-points[previous].y);previous=j;
   }
   if(travelled<5){approved[i]=0;break;}
  }
 }
 let snappedVertices=0;
 const candidate=points.map((p,i)=>{
  const move=approved[i];if(!move)return p;
  // Weighted radial smoothing; never move inward beyond ray evidence.
  const prev=(i+n-1)%n,next=(i+1)%n;
  const radius=radii[i]-move;
  const smoothed=.25*(radii[prev]-approved[prev])+.5*radius+.25*(radii[next]-approved[next]);
  const safeRadius=Math.min(radii[i],Math.max(radius,smoothed));
  const amount=radii[i]-safeRadius;if(amount<.5)return p;
  snappedVertices++;return {x:p.x+ux[i]*amount,y:p.y+uy[i]*amount};
 });
 if(!snappedVertices||!simplePolygon(candidate))return;
 // Final raster veto: no newly included pixels, no detected non-paper
 // pixels removed. This also guards interpolated segments and concave notches.
 const cut=polygonMask(candidate,w,h);let snappedPixels=0,originalPixels=0;
 for(let p=0;p<mask.length;p++){
  if(mask[p])originalPixels++;
  if(!mask[p]&&cut[p])return;
  if(!mask[p]||cut[p])continue;
  const x=p%w+.5,y=Math.floor(p/w)+.5,c=sample(x,y);
  if(!c||!paper(c))return;
  snappedPixels++;
 }
 if(snappedPixels<12||snappedPixels>originalPixels*.18)return;
 // The analysis grid may be smaller than the sensor. Verify exact source
 // scanlines before accepting the polygon, rather than resampling the
 // output or allocating two full-sized sensor masks.
 if(sx!==1||sy!==1){
  const runs=(poly:HooverPoint[],row:number):[number,number][]=>{
   const y=(row+.5)/sy,xs:number[]=[];
   for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];if((a.y>y)!==(b.y>y))xs.push((a.x+(y-a.y)*(b.x-a.x)/(b.y-a.y))*sx);}
   xs.sort((a,b)=>a-b);const out:[number,number][]=[];
   for(let i=0;i+1<xs.length;i+=2){const l=Math.max(0,Math.ceil(xs[i]-.5)),r=Math.min(image.width,Math.ceil(xs[i+1]-.5));if(r>l)out.push([l,r]);}
   return out;
  };
  const sourcePaper=(row:number,l:number,r:number)=>{
   for(let x=l;x<r;x++){const p=(row*image.width+x)*4;if(image.data[p+3]!==255||!paper(rgbLab(image.data[p],image.data[p+1],image.data[p+2])))return false;}
   return true;
  };
  for(let y=0;y<image.height;y++){
   const before=runs(outline,y),after=runs(candidate,y);
   // Every retained run must be wholly covered by the old contour.
   for(const [l,r] of after)if(!before.some(([a,b])=>a<=l&&b>=r))return;
   for(const [l,r] of before){
    let cursor=l;
    for(const [a,b] of after){if(b<=cursor||a>=r)continue;if(a>cursor&&!sourcePaper(y,cursor,Math.min(a,r)))return;cursor=Math.min(r,Math.max(cursor,b));if(cursor===r)break;}
    if(cursor<r&&!sourcePaper(y,cursor,r))return;
   }
  }
 }
 return {outline:candidate,snappedPixels,snappedVertices};
}
