import { exteriorGate } from '@/lib/pixelhoover/exterior';
import { bounce, createRobots, directed, isCoinEdge, quadrant } from '@/lib/pixelhoover/robots';
import type { HooverWorld, RobotMemory } from '@/lib/pixelhoover/robots';
import type { HooverOptions, HooverRaster, HooverRobot, HooverStats, HooverStatus } from '@/lib/pixelhoover/types';
export class PixelHooverQuad {
 readonly world:HooverWorld;readonly robots:HooverRobot[];private memories:RobotMemory[];private eligible:number;private protectedInterior:number;private opaque:number;private processingMs=0;private status:HooverStatus='cleaning';
 constructor(image:HooverRaster,options:HooverOptions){
  const start=performance.now(),{width:w,height:h,data}=image;
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<16||h<16||w*h>12_000_000||data.length!==w*h*4)throw new Error('Use an image at least 16 pixels per side and at most 12 megapixels for this local experiment.');
  if(!Number.isFinite(options.saturation)||options.saturation<0||options.saturation>100||!Number.isFinite(options.brightness)||options.brightness<0||options.brightness>100||![1,2,4,8].includes(options.brush))throw new Error('Invalid Pixel Hoover thresholds or brush size.');
  const gate=exteriorGate(image,options),remaining=new Uint32Array(4);for(let p=0;p<w*h;p++)if(gate.cells[p]===2&&data[p*4+3])remaining[quadrant(p%w,Math.floor(p/w),w,h)]++;
  let seed=0x1f123bb5;this.world={image,options:{...options},gate:gate.cells,mask:new Uint8Array(w*h),visited:new Uint8Array(w*h),directions:new Uint8Array(w*h),brushed:new Uint8Array(w*h),remaining,consumed:0,random:()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296;}};
  this.eligible=gate.eligible;this.protectedInterior=gate.protectedInterior;this.opaque=gate.opaque;this.robots=createRobots(w,h);for(const bot of this.robots)bot.radius=options.brush;this.memories=this.robots.map(bot=>({stack:new Int32Array((bot.right-bot.left)*(bot.bottom-bot.top)),depth:0,scan:0,bounceVisits:new Map<number,number>()}));
  for(const bot of this.robots){if(!remaining[bot.id]){bot.mode='idle';continue;}if(isCoinEdge(this.world,bot.x,bot.y)){let best=-1,distance=Infinity;const cx=bot.id%2===0?bot.left:bot.right-1,cy=bot.id<2?bot.top:bot.bottom-1;for(let y=bot.top;y<bot.bottom;y++)for(let x=bot.left;x<bot.right;x++)if(gate.cells[y*w+x]===2){const d=(x-cx)**2+(y-cy)**2;if(d<distance){distance=d;best=y*w+x;}}if(best>=0){bot.x=best%w+.5;bot.y=Math.floor(best/w)+.5;}}}
  if(!this.eligible)this.status=this.opaque?'no-background':'no-foreground';this.processingMs=performance.now()-start;
 }
 get done():boolean{return this.status!=='cleaning';}
 get mask():Uint8Array{return this.world.mask;}
 private radius():number{const fraction=this.eligible?(this.eligible-this.world.consumed)/this.eligible:0;return Math.min(this.world.options.brush,fraction>.5?8:fraction>.15?4:fraction>.02?2:1);}
 advance(rounds=100):void{
  if(!Number.isInteger(rounds)||rounds<1||rounds>10000)throw new Error('Invalid robot work budget.');if(this.done)return;const start=performance.now();
  for(let round=0;round<rounds&&!this.done;round++){
   for(const bot of this.robots){bot.radius=this.radius();if(!this.world.remaining[bot.id]){bot.mode='idle';continue;}bot.steps++;if(bot.mode==='bounce')bounce(this.world,bot,this.memories[bot.id]);else directed(this.world,bot,this.memories[bot.id]);}
   if(this.world.consumed===this.eligible){this.status=this.opaque===this.eligible?'no-foreground':'complete';for(const bot of this.robots){bot.mode='idle';bot.radius=this.radius();}}
   else if(this.robots.every(bot=>bot.mode==='idle'))throw new Error('Coverage stalled with removable pixels remaining. Restart the experiment.');
  }
  this.processingMs+=performance.now()-start;
 }
 stats(activeMs=this.processingMs):HooverStats{return {status:this.status,width:this.world.image.width,height:this.world.image.height,eligible:this.eligible,consumed:this.world.consumed,remaining:this.eligible-this.world.consumed,protectedInterior:this.protectedInterior,retainedOpaque:this.opaque-this.world.consumed,radius:this.radius(),processingMs:this.processingMs,activeMs,robots:this.robots.map(bot=>({...bot}))};}
 preview(maxSide=900):HooverRaster{const {width:w,height:h,data}=this.world.image,scale=Math.min(1,maxSide/Math.max(w,h)),width=Math.max(1,Math.round(w*scale)),height=Math.max(1,Math.round(h*scale)),out=new Uint8ClampedArray(width*height*4);for(let y=0;y<height;y++)for(let x=0;x<width;x++){const p=Math.min(h-1,Math.floor(y*h/height))*w+Math.min(w-1,Math.floor(x*w/width)),i=(y*width+x)*4;out.set(data.subarray(p*4,p*4+4),i);if(this.world.mask[p])out[i+3]=0;}return {width,height,data:out};}
}
