import { detectHooverCoin } from '@/lib/pixelhoover/detect';
import { bounce, createRobots, directed, quadrant } from '@/lib/pixelhoover/robots';
import type { HooverWorld, RobotMemory } from '@/lib/pixelhoover/robots';
import type { HooverDetection, HooverOptions, HooverRaster, HooverRobot, HooverSnapshot, HooverStats } from '@/lib/pixelhoover/types';
/** Isolation is performed once. The four robots sweep a SEPARATE foreground dust mask, never the photograph's alpha. */
export class ContourHooverQuad {
 readonly world:HooverWorld;readonly robots:HooverRobot[];readonly detection:HooverDetection;readonly mask:Uint8Array;private memories:RobotMemory[];private eligible=0;private processingMs:number;private complete=false;
 constructor(image:HooverRaster,options:HooverOptions){
  if(![1,2,4,8].includes(options.brush))throw new Error('Choose a brush radius of 1, 2, 4 or 8.');const prepared=detectHooverCoin(image,options.mode==='protected',options.rimCleanup!==false,options.experimentalAttachment===true),{width:w,height:h,data}=prepared.image,{centroid}=prepared.detection;this.detection=prepared.detection;this.mask=prepared.removal;this.processingMs=this.detection.detectionMs;const remaining=new Uint32Array(4),gate=Uint8Array.from(prepared.foreground,(v,p)=>v&&data[p*4+3]?2:0);
  for(let p=0;p<gate.length;p++)if(gate[p]===2){remaining[quadrant(p%w+.5,Math.floor(p/w)+.5,w,h,centroid.x,centroid.y)]++;this.eligible++;}
  let seed=0x1f123bb5;this.world={image:prepared.image,options:{...options},gate,mask:new Uint8Array(w*h),visited:new Uint8Array(w*h),directions:new Uint8Array(w*h),brushed:new Uint8Array(w*h),remaining,consumed:0,divider:centroid,polygon:this.detection.polygon,random:()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296;}};
  this.robots=createRobots(w,h,centroid.x,centroid.y);this.memories=this.robots.map(bot=>({stack:new Int32Array((bot.right-bot.left)*(bot.bottom-bot.top)),depth:0,scan:0,bounceVisits:new Map<number,number>()}));
  for(const bot of this.robots){bot.radius=options.brush;if(!remaining[bot.id]){bot.mode='idle';continue;}let best=-1,distance=Infinity;const target={x:bot.id%2===0?bot.left:bot.right,y:bot.id<2?bot.top:bot.bottom};for(let y=bot.top;y<bot.bottom;y++)for(let x=bot.left;x<bot.right;x++)if(gate[y*w+x]===2){const d=(x-target.x)**2+(y-target.y)**2;if(d<distance){best=y*w+x;distance=d;}}if(best>=0){bot.x=best%w+.5;bot.y=Math.floor(best/w)+.5;}}
 }
 get done():boolean{return this.complete;}
 private radius():number {const fraction=(this.eligible-this.world.consumed)/this.eligible;return Math.min(this.world.options.brush,fraction>.5?8:fraction>.15?4:fraction>.02?2:1);}
 advance(rounds=100):void {
  if(!Number.isInteger(rounds)||rounds<1||rounds>10000)throw new Error('Invalid robot work budget.');if(this.done)return;const start=performance.now();
  for(let round=0;round<rounds&&!this.done;round++){for(const bot of this.robots){bot.radius=this.radius();if(!this.world.remaining[bot.id]){bot.mode='idle';continue;}bot.steps++;if(bot.mode==='bounce')bounce(this.world,bot,this.memories[bot.id]);else directed(this.world,bot,this.memories[bot.id]);}if(this.world.consumed===this.eligible){this.complete=true;for(const bot of this.robots)bot.mode='idle';}else if(this.robots.every(bot=>bot.mode==='idle'))throw new Error('Foreground sweep stalled. Restart with a clearer photograph.');}
  this.processingMs+=performance.now()-start;
 }
 stats(activeMs=this.processingMs):HooverStats {return {status:this.done?'complete':'cleaning',width:this.world.image.width,height:this.world.image.height,eligible:this.eligible,consumed:this.world.consumed,remaining:this.eligible-this.world.consumed,protectedInterior:this.eligible,retainedOpaque:this.eligible,radius:this.radius(),processingMs:this.processingMs,activeMs,robots:this.robots.map(bot=>({...bot})),detection:this.detection};}
 preview(maxSide=900):HooverRaster {return this.snapshot(0,maxSide).preview;}
 snapshot(activeMs:number,maxSide=900):HooverSnapshot {const {width:w,height:h,data}=this.world.image,scale=Math.min(1,maxSide/Math.max(w,h)),width=Math.max(1,Math.round(w*scale)),height=Math.max(1,Math.round(h*scale)),out=new Uint8ClampedArray(width*height*4),dust=new Uint8Array(width*height);for(let y=0;y<height;y++)for(let x=0;x<width;x++){const p=Math.min(h-1,Math.floor((y+.5)*h/height))*w+Math.min(w-1,Math.floor((x+.5)*w/width)),q=y*width+x;out.set(data.subarray(p*4,p*4+4),q*4);dust[q]=this.world.gate[p]===2&&!this.world.mask[p]?1:0;}return {stats:this.stats(activeMs),preview:{width,height,data:out},dust};}
}
