import type { ExactCutoutResult, Point } from './frozenCoinEngine';
export interface HooverBot {id:number;quadrant:number;x:number;y:number;vx:number;vy:number;radius:number}
type Rect={left:number;top:number;right:number;bottom:number};
function segmentNormal(p:Point,poly:Point[]):Point{
 let best=Infinity,n={x:0,y:-1};
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],dx=b.x-a.x,dy=b.y-a.y;
  const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));
  const nx=p.x-a.x-t*dx,ny=p.y-a.y-t*dy,d=Math.hypot(nx,ny);
  if(d<best&&d>0){best=d;n={x:nx/d,y:ny/d};}
 }
 return n;
}
/** Conservative union of every opaque source-sampled pixel and the actual
 * polygon (edge bounding boxes included). Integral grid tests the ENTIRE
 * square chassis and its swept box, not eight discrete perimeter samples. */
export class FrozenHooverPhysics {
 readonly bots:HooverBot[]=[];
 readonly protectedMask:Uint8Array;
 private readonly integral:Uint32Array;
 private readonly w:number;private readonly h:number;
 readonly center:Point;
 private readonly polygon:Point[];
 constructor(cutout:ExactCutoutResult){
  this.w=cutout.width;this.h=cutout.height;this.center=cutout.croppedCentroid;this.polygon=cutout.croppedPolygon;
  const {w,h}=this,poly=this.polygon;
  if(w<1||h<1||cutout.rgba.length!==w*h*4||poly.length<3||!poly.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))||!Number.isFinite(this.center.x)||!Number.isFinite(this.center.y)||this.center.x<=0||this.center.x>=w||this.center.y<=0||this.center.y>=h)throw new Error('Invalid protected coin geometry.');
  const mask=this.protectedMask=new Uint8Array(w*h);
  for(let i=0;i<mask.length;i++)if(cutout.rgba[i*4+3])mask[i]=1;
  for(let y=0;y<h;y++){
   const hits:number[]=[];
   for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];if((a.y>y+.5)!==(b.y>y+.5))hits.push(a.x+((y+.5-a.y)/(b.y-a.y))*(b.x-a.x));}
   hits.sort((a,b)=>a-b);
   for(let k=0;k+1<hits.length;k+=2)for(let x=Math.max(0,Math.floor(hits[k]));x<=Math.min(w-1,Math.ceil(hits[k+1]));x++)mask[y*w+x]=1;
  }
  for(let i=0;i<poly.length;i++){
   const a=poly[i],b=poly[(i+1)%poly.length];
   for(let y=Math.max(0,Math.floor(Math.min(a.y,b.y)));y<=Math.min(h-1,Math.ceil(Math.max(a.y,b.y)));y++)
    for(let x=Math.max(0,Math.floor(Math.min(a.x,b.x)));x<=Math.min(w-1,Math.ceil(Math.max(a.x,b.x)));x++)mask[y*w+x]=1;
  }
  this.integral=new Uint32Array((w+1)*(h+1));
  for(let y=0;y<h;y++){let row=0;for(let x=0;x<w;x++){row+=mask[y*w+x];this.integral[(y+1)*(w+1)+x+1]=row+this.integral[y*(w+1)+x+1];}}
  const radius=Math.max(2,Math.min(6,Math.floor(Math.min(w,h)/45)));
  for(let q=0;q<4;q++){
   const b=this.bounds(q,radius),x0=q%2?Math.floor(b.right):Math.ceil(b.left),y0=q>=2?Math.floor(b.bottom):Math.ceil(b.top),dx=q%2?-1:1,dy=q>=2?-1:1;
   let spawn:Point|undefined;
   for(let y=y0;y>=b.top&&y<=b.bottom&&!spawn;y+=dy)for(let x=x0;x>=b.left&&x<=b.right;x+=dx){if(this.isClear(q,radius,x,y,x,y)){spawn={x,y};break;}}
   if(spawn){const angle=(q*90+35)*Math.PI/180;this.bots.push({id:q,quadrant:q,...spawn,vx:Math.cos(angle),vy:Math.sin(angle),radius});}
  }
 }
 bounds(q:number,r:number):Rect{return {left:(q%2?this.center.x:0)+r,top:(q>=2?this.center.y:0)+r,right:(q%2?this.w:this.center.x)-r,bottom:(q>=2?this.h:this.center.y)-r};}
 isClear(q:number,r:number,x0:number,y0:number,x1:number,y1:number):boolean{
  const b=this.bounds(q,r);
  if(![x0,y0,x1,y1].every(Number.isFinite)||Math.min(x0,x1)<b.left||Math.max(x0,x1)>b.right||Math.min(y0,y1)<b.top||Math.max(y0,y1)>b.bottom)return false;
  const l=Math.max(0,Math.floor(Math.min(x0,x1)-r)),t=Math.max(0,Math.floor(Math.min(y0,y1)-r)),rr=Math.min(this.w,Math.ceil(Math.max(x0,x1)+r)),bb=Math.min(this.h,Math.ceil(Math.max(y0,y1)+r)),stride=this.w+1,i=this.integral;
  return i[bb*stride+rr]-i[t*stride+rr]-i[bb*stride+l]+i[t*stride+l]===0;
 }
 advance(seconds:number,pixelsPerSecond=132,onSweep?:(bot:HooverBot)=>void){
  const distance=Math.min(.1,Math.max(0,seconds))*Math.min(480,Math.max(0,pixelsPerSecond)),steps=Math.max(1,Math.ceil(distance/.75)),step=distance/steps;
  for(const bot of this.bots)for(let i=0;i<steps;i++){
   const b=this.bounds(bot.quadrant,bot.radius),r=bot.radius;
   let x=bot.x+bot.vx*step,y=bot.y+bot.vy*step;
   if(x<b.left||x>b.right){bot.vx*=-1;x=Math.min(b.right,Math.max(b.left,x));}
   if(y<b.top||y>b.bottom){bot.vy*=-1;y=Math.min(b.bottom,Math.max(b.top,y));}
   if(!this.isClear(bot.quadrant,r,bot.x,bot.y,x,y)){
    const n=segmentNormal(bot,this.polygon),dot=bot.vx*n.x+bot.vy*n.y;
    if(dot<0){bot.vx-=2*dot*n.x;bot.vy-=2*dot*n.y;}else{bot.vx*=-1;bot.vy*=-1;}
    x=bot.x+bot.vx*step;y=bot.y+bot.vy*step;
    if(!this.isClear(bot.quadrant,r,bot.x,bot.y,x,y)){
     // Try tangential escapes, all through the same swept collision guard.
     const choices=[{x:bot.x+bot.vx*step,y:bot.y},{x:bot.x,y:bot.y+bot.vy*step},{x:bot.x-bot.vy*step,y:bot.y+bot.vx*step},{x:bot.x+bot.vy*step,y:bot.y-bot.vx*step}];
     const next=choices.find(p=>this.isClear(bot.quadrant,r,bot.x,bot.y,p.x,p.y));
     if(!next)continue;
     x=next.x;y=next.y;const d=Math.hypot(x-bot.x,y-bot.y);if(d>0){bot.vx=(x-bot.x)/d;bot.vy=(y-bot.y)/d;}
    }
   }
   bot.x=x;bot.y=y;onSweep?.(bot);
  }
 }
}
