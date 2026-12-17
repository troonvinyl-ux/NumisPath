import { rgbLab } from '@/lib/pixelhoover/lab';
import { insidePolygon, polygonArea, polygonCentroid, simplePolygon } from '@/lib/pixelhoover/polygon';
import type { HooverPoint, HooverRaster } from '@/lib/pixelhoover/types';
import type { LabColour } from '@/lib/pixelhoover/lab';

type Lab = [number, number, number];

/** Radial shrink-wrap: only move points with a supported background-to-metal
 * transition. Unsupported/flush arcs and existing flan notches are protected.
 * All coordinates refer to the analysis raster, not the original photo. */
export function shrinkWrapToRim(
  outline: HooverPoint[], centre: HooverPoint, labData: Float32Array,
  width: number, height: number, bgLab: Lab, bgTolerance = 18
): HooverPoint[] {
  if (outline.length < 3 || labData.length !== width * height * 3 ||
      !insidePolygon(centre, outline)) return outline;
  const sampleLab = (x: number, y: number): Lab => {
    // Polygon coordinates describe pixel edges; LAB samples are pixel centres.
    const ix = Math.max(0, Math.min(width - 1, Math.round(x - .5)));
    const iy = Math.max(0, Math.min(height - 1, Math.round(y - .5)));
    const idx = (iy * width + ix) * 3;
    return [labData[idx], labData[idx + 1], labData[idx + 2]];
  };
  const labDist = (a: Lab, b: Lab) => Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]);
  // Subdivide long contour segments, retaining every original corner.
  const dense: HooverPoint[] = [];
  for (let i=0;i<outline.length;i++) {
    const p=outline[i], q=outline[(i+1)%outline.length];
    const count=Math.max(1,Math.ceil(Math.hypot(q.x-p.x,q.y-p.y)/3.5));
    for(let k=0;k<count;k++)dense.push({x:p.x+(q.x-p.x)*k/count,y:p.y+(q.y-p.y)*k/count});
  }
  if (dense.length > 4000) return outline;
  const rays = dense.map(pt => {
    const dx=pt.x-centre.x,dy=pt.y-centre.y,r0=Math.hypot(dx,dy);
    const ux=dx/r0,uy=dy/r0;
    const at=(r:number)=>sampleLab(centre.x+ux*r,centre.y+uy*r);
    const dist=(r:number)=>labDist(at(r),bgLab);
    // If there is already metal immediately inside the existing rim, leave it alone.
    if(r0<12 || dist(r0-1.5)>bgTolerance || dist(r0+2.5)>bgTolerance)
      return {r0,ux,uy,cut:0};
    const minR=Math.max(r0*.84,r0-28),maxR=r0*1.02;
    let bestR=r0,maxEdge=0;
    for(let r=maxR;r>=minR;r-=.75){
      const curr=at(r),outer=at(r+2.5),inner=at(r-2.5);
      const bgDiff=labDist(curr,bgLab),edgeJump=labDist(outer,inner);
      const outDist=labDist(outer,bgLab),inDist=labDist(inner,bgLab);
      // Reject interior relief, shadow-only boundaries, and metal-to-background steps.
      if(r<r0-1.5 && outDist<=bgTolerance && inDist>bgTolerance*1.6 &&
         inDist-outDist>=12 && edgeJump>Math.max(12,maxEdge)){
        maxEdge=edgeJump;bestR=r;
      }
      if(bgDiff>bgTolerance*1.6 && maxEdge>12 && r<bestR-1.5)break;
    }
    // No credible inward edge: keep the existing contour exactly.
    if(!maxEdge)return {r0,ux,uy,cut:0};
    // A blown-out metallic rim can be close to the background in LAB distance.
    // Veto brighter material or a discontinuous strip between edge and outline.
    for(let r=bestR+1;r<=r0;r+=.75){
      const exterior=at(r);
      if(exterior[0]>bgLab[0]+2 || labDist(exterior,bgLab)>bgTolerance)return {r0,ux,uy,cut:0};
    }
    // Sample rounding and polygon interpolation need a subpixel safety margin.
    return {r0,ux,uy,cut:Math.max(0,Math.min(r0-minR,r0-bestR-.75))};
  });
  const n=rays.length;
  let changed=0;
  const result=dense.map((pt,i)=>{
    const {r0,ux,uy,cut}=rays[i];
    if(!cut)return pt;
    // Smooth the proposed inward displacement, not the absolute radius:
    // absolute-radius averaging would round irregular flans and move flush arcs.
    const prev=rays[(i+n-1)%n].cut,next=rays[(i+1)%n].cut;
    if(!prev||!next)return pt;
    let sum=0,weightSum=0;
    for(let k=-4;k<=4;k++){
      const index=((i+k)%n+n)%n,w=Math.exp(-(k*k)/8);
      sum+=rays[index].cut*w;weightSum+=w;
    }
    const finalR=r0-Math.min(cut,sum/weightSum);
    changed++;
    return {x:centre.x+ux*finalR,y:centre.y+uy*finalR};
  });
  const area=Math.abs(polygonArea(outline)),removed=area-Math.abs(polygonArea(result));
  if(!changed || removed<=0 || removed>area*.20 || !simplePolygon(result))return outline;
  return result;
}

/** Adapter for the existing detector's downsampled coordinate system. */
export function refineRadialRim(image: HooverRaster,width:number,height:number,outline:HooverPoint[],background:LabColour):HooverPoint[]{
  // Do not hide the detector's existing clipped-photo diagnostics.
  if(outline.some(p=>p.x<=0||p.y<=0||p.x>=width||p.y>=height))return outline;
  const labData=new Float32Array(width*height*3);
  for(let y=0;y<height;y++){
    const sy=Math.min(image.height-1,Math.floor((y+.5)*image.height/height));
    for(let x=0;x<width;x++){
      const sx=Math.min(image.width-1,Math.floor((x+.5)*image.width/width)),i=(sy*image.width+sx)*4;
      const c=image.data[i+3]?rgbLab(image.data[i],image.data[i+1],image.data[i+2]):background;
      const p=(y*width+x)*3;
      labData[p]=c.l;labData[p+1]=c.a;labData[p+2]=c.b;
    }
  }
  return shrinkWrapToRim(outline,polygonCentroid(outline),labData,width,height,[background.l,background.a,background.b]);
}
