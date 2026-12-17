import { rgbLab, type LabColour } from '@/lib/pixelhoover/lab';
import { insidePolygon, polygonArea, polygonCentroid, simplePolygon } from '@/lib/pixelhoover/polygon';
import type { HooverPoint, HooverRaster } from '@/lib/pixelhoover/types';

const RAYS=360,TAU=2*Math.PI;
const distance=(a:LabColour,b:LabColour)=>Math.hypot(a.l-b.l,a.a-b.a,a.b-b.b);
const angleOf=(p:HooverPoint,c:HooverPoint)=>(Math.atan2(p.y-c.y,p.x-c.x)+TAU)%TAU;

/** Final local-surface pass. No circle/ellipse fit; each ray has its own
 * independently observed metal boundary. All distances are analysis pixels.
 * Clipped, non-star-shaped, and uncertain outlines retain their original path. */
export function shrinkWrapToMetalRim(image:HooverRaster,w:number,h:number,outline:HooverPoint[]):HooverPoint[]{
 if(outline.length<3||outline.some(p=>p.x<9||p.y<9||p.x>w-9||p.y>h-9))return outline;
 const centre=polygonCentroid(outline),area=Math.abs(polygonArea(outline));
 if(!insidePolygon(centre,outline))return outline;
 // Sample source pixels on demand. Do not build another full LAB image.
 const cache=new Map<number,LabColour>();
 const sample=(x:number,y:number):LabColour|undefined=>{
  if(x<0||y<0||x>=w||y>=h)return;
  const ax=Math.floor(x),ay=Math.floor(y),key=ay*w+ax,known=cache.get(key);
  if(known)return known;
  const sx=Math.min(image.width-1,Math.floor((ax+.5)*image.width/w)),sy=Math.min(image.height-1,Math.floor((ay+.5)*image.height/h)),p=(sy*image.width+sx)*4;
  if(image.data[p+3]!==255)return;
  const colour=rgbLab(image.data[p],image.data[p+1],image.data[p+2]);cache.set(key,colour);return colour;
 };
 const rays:{dx:number;dy:number;r0:number;lock:number;cut:number;bg:LabColour;threshold:number}[]=[];
 for(let i=0;i<RAYS;i++){
  const a=i*TAU/RAYS,dx=Math.cos(a),dy=Math.sin(a),hits:number[]=[];
  for(let j=0;j<outline.length;j++){
   const p=outline[j],q=outline[(j+1)%outline.length],ex=q.x-p.x,ey=q.y-p.y,den=dx*ey-dy*ex;
   if(Math.abs(den)<1e-9)continue;
   const ax=p.x-centre.x,ay=p.y-centre.y,t=(ax*ey-ay*ex)/den,u=(ax*dy-ay*dx)/den;
   if(t>0&&u>=-1e-9&&u<1-1e-9)hits.push(t);
  }
  // Avoid closing genuine deep concavities or cutting a second metal interval.
  if(hits.length!==1||hits[0]<12)return outline;
  const r0=hits[0],at=(r:number)=>sample(centre.x+dx*r,centre.y+dy*r);
  const outer:LabColour[]=[];
  for(let k=2;k<=8;k++){const c=at(r0+k);if(c)outer.push(c);}
  if(outer.length<7)return outline;
  const bg={l:0,a:0,b:0};
  for(const c of outer){bg.l+=c.l/outer.length;bg.a+=c.a/outer.length;bg.b+=c.b/outer.length;}
  const bgStd=Math.sqrt(outer.reduce((s,c)=>s+distance(c,bg)**2,0)/outer.length);
  const threshold=Math.max(16,bgStd*2.8);
  const ray={dx,dy,r0,lock:r0,cut:0,bg,threshold};rays.push(ray);
  // A high-variance or clipped surface is not reliable background evidence.
  if(bgStd>15)continue;
  const minR=r0-Math.min(35,r0*.20);
  let backgroundRun=0,bright=false,lock:number|undefined;
  for(let r=r0+4;r>=minR;r-=.5){
   const c=at(r);if(!c)break;
   if(distance(c,bg)<threshold){
    // Preserve a bright rim that is nearly the same colour as the surface.
    if(r<=r0&&c.l>bg.l+2.5)bright=true;
    backgroundRun+=.5;continue;
   }
   // Require 3 continuous analysis pixels beyond the boundary; single grain
   // specks must not terminate the ray.
   let solid=true;
   for(let k=.5;k<=3;k+=.5){const next=at(r-k);if(!next||distance(next,bg)<threshold){solid=false;break;}}
   if(!solid)continue;
   if(backgroundRun>=4&&!bright&&r<r0-1.5)lock=r;
   break;
  }
  if(lock===undefined)continue;
  ray.lock=lock;
  // Start from a conservative subpixel outer boundary; the final .75px shave
  // is allowed only in the verified background, never beyond the metal lock.
  const outerBoundary=lock+1.5;
  const microShavedBoundary=outerBoundary-.75;
  ray.cut=Math.max(0,Math.min(r0-minR,r0-microShavedBoundary));
 }
 const cuts=rays.map((r,i)=>{
  if(!r.cut)return 0;
  // Reject narrow isolated radial cuts (e.g. a protected tear or highlight).
  let support=0;for(let k=-4;k<=4;k++)if(rays[(i+k+RAYS)%RAYS].cut>0)support++;
  if(support<8)return 0;
  let sum=0,weight=0;
  for(let k=-3;k<=3;k++){
   const q=rays[(i+k+RAYS)%RAYS],v=4-Math.abs(k);
   if(q.cut){sum+=(q.r0-q.cut)*v;weight+=v;}
  }
  // Smooth the independently locked radii, not the scalloped provisional
  // outline. Never average a corner inward beyond its own observed edge.
  const smoothed=Math.max(r.r0-r.cut,sum/weight);
  return Math.max(0,r.r0-smoothed);
 });
 if(!cuts.some(c=>c>.5))return outline;
 // Preserve the original polygon on unmodified arcs, including sharp corners.
 // Retain exact original vertices at the ends of each refined sector.
 const points=rays.map((r,i)=>({angle:i*TAU/RAYS,x:centre.x+r.dx*(r.r0-cuts[i]),y:centre.y+r.dy*(r.r0-cuts[i])}));
 for(const p of outline){
  const angle=angleOf(p,centre),index=angle/TAU*RAYS,i=Math.floor(index)%RAYS,j=(i+1)%RAYS;
  if(!cuts[i]||!cuts[j])points.push({...p,angle});
 }
 points.sort((a,b)=>a.angle-b.angle);
 const result:HooverPoint[]=[];
 for(const p of points){const last=result.at(-1);if(!last||Math.hypot(p.x-last.x,p.y-last.y)>1e-6)result.push({x:p.x,y:p.y});}
 if(result.length>2&&Math.hypot(result[0].x-result.at(-1)!.x,result[0].y-result.at(-1)!.y)<1e-6)result.pop();
 const removed=area-Math.abs(polygonArea(result));
 if(removed<=0||removed>area*.36||!simplePolygon(result))return outline;
 // Keep the same winding direction as the detector's input.
 return polygonArea(outline)*polygonArea(result)<0?result.reverse():result;
}
