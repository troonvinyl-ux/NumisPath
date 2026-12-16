import { firstPerimeterHit, insidePolygon, nearestNormal } from '@/lib/pixelhoover/polygon';
import type { HooverOptions, HooverPoint, HooverRaster, HooverRobot } from '@/lib/pixelhoover/types';
export interface RobotMemory { stack:Int32Array; depth:number; scan:number; bounceVisits:Map<number,number> }
export interface HooverWorld { image:HooverRaster; options:HooverOptions; gate:Uint8Array; mask:Uint8Array; visited:Uint8Array; directions:Uint8Array; brushed:Uint8Array; remaining:Uint32Array; consumed:number; random:()=>number; divider?:HooverPoint; polygon?:HooverPoint[] }
export const quadrant=(x:number,y:number,w:number,h:number,cx=Math.floor(w/2),cy=Math.floor(h/2))=>(y<cy?0:2)+(x<cx?0:1);
export function createRobots(w:number,h:number,cx=Math.floor(w/2),cy=Math.floor(h/2)):HooverRobot[]{const mx=Math.max(0,Math.min(w,Math.ceil(cx-.5))),my=Math.max(0,Math.min(h,Math.ceil(cy-.5)));return [[0,0,mx,my],[mx,0,w,my],[0,my,mx,h],[mx,my,w,h]].map(([left,top,right,bottom],id)=>({id,left,top,right,bottom,x:Math.max(left,Math.min(right-1,id%2===0?left+12:right-12)),y:Math.max(top,Math.min(bottom-1,id<2?top+12:bottom-12)),vx:id%2===0?3.5:-3.5,vy:id<2?2.8:-2.8,radius:8,consumed:0,mode:'bounce',steps:0,redeployments:0,memoryCells:0}));}
export function isCoinEdge(world:HooverWorld,x:number,y:number):boolean{const {width:w,height:h}=world.image;x=Math.floor(x);y=Math.floor(y);return x<0||y<0||x>=w||y>=h||world.gate[y*w+x]!==2;}
interface BrushOffset { dx:number; dy:number }
const BRUSHES=new Map<number,BrushOffset[]>([1,2,4,8].map(radius=>{const offsets:BrushOffset[]=[];for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++)if(dx*dx+dy*dy<=radius*radius)offsets.push({dx,dy});return [radius,offsets];}));
export function eatPixels(world:HooverWorld,bot:HooverRobot):void{const {width:w,height:h,data}=world.image,r=bot.radius,cx=Math.floor(bot.x),cy=Math.floor(bot.y),centre=cy*w+cx;if(world.brushed[centre]>=r)return;world.brushed[centre]=r;for(const {dx,dy} of BRUSHES.get(r)!){const x=cx+dx,y=cy+dy;if(x<0||y<0||x>=w||y>=h)continue;const p=y*w+x;if(world.mask[p]||world.gate[p]!==2||!data[p*4+3])continue;world.mask[p]=1;bot.consumed++;world.consumed++;world.remaining[quadrant(x+.5,y+.5,w,h,world.divider?.x,world.divider?.y)]--;}}
/** Sample the entire motion, including both cells at diagonal corners, to prevent tunnelling across thin rim barriers. */
function safeMotion(world:HooverWorld,bot:HooverRobot,x:number,y:number):boolean{if(world.polygon&&(!insidePolygon({x,y},world.polygon)||firstPerimeterHit(bot,{x,y},world.polygon)))return false;if(x<bot.left||x>=bot.right||y<bot.top||y>=bot.bottom)return false;if(world.divider&&quadrant(x,y,world.image.width,world.image.height,world.divider.x,world.divider.y)!==bot.id)return false;const n=Math.ceil(Math.max(Math.abs(x-bot.x),Math.abs(y-bot.y))*4);let px=Math.floor(bot.x),py=Math.floor(bot.y);for(let i=1;i<=n;i++){const nx=bot.x+(x-bot.x)*i/n,ny=bot.y+(y-bot.y)*i/n,cx=Math.floor(nx),cy=Math.floor(ny);if(isCoinEdge(world,nx,ny)||(cx!==px&&cy!==py&&(isCoinEdge(world,cx,py)||isCoinEdge(world,px,cy))))return false;px=cx;py=cy;}return true;}
function bounceOnPerimeter(world:HooverWorld,bot:HooverRobot):void {
 const x=bot.x+bot.vx,y=bot.y+bot.vy,polygon=world.polygon!;
 const divider=world.divider!,left=Math.max(bot.left,bot.id%2?divider.x:bot.left),right=Math.min(bot.right,bot.id%2?bot.right:divider.x),top=Math.max(bot.top,bot.id>=2?divider.y:bot.top),bottom=Math.min(bot.bottom,bot.id>=2?bot.bottom:divider.y);
 let dividerTime=Infinity,dividerNormal:HooverPoint={x:0,y:0};
 const consider=(t:number,n:HooverPoint)=>{if(t>=0&&t<=1&&t<dividerTime){dividerTime=t;dividerNormal=n;}};
 if(bot.vx<0&&x<left)consider((left-bot.x)/bot.vx,{x:1,y:0});
 if(bot.vx>0&&x>=right)consider((right-bot.x)/bot.vx,{x:1,y:0});
 if(bot.vy<0&&y<top)consider((top-bot.y)/bot.vy,{x:0,y:1});
 if(bot.vy>0&&y>=bottom)consider((bottom-bot.y)/bot.vy,{x:0,y:1});
 const rim=firstPerimeterHit(bot,{x,y},polygon);
 if(!rim&&dividerTime===Infinity&&safeMotion(world,bot,x,y)){bot.x=x;bot.y=y;return;}
 const dividerFirst=dividerTime<Infinity&&(!rim||dividerTime<=rim.t);
 const normal=dividerFirst?dividerNormal:rim?.normal??nearestNormal({x,y},polygon);
 if(dividerFirst)bot.dividerBounces=(bot.dividerBounces??0)+1;else bot.boundaryBounces=(bot.boundaryBounces??0)+1;
 const dot=bot.vx*normal.x+bot.vy*normal.y;bot.vx-=2*dot*normal.x;bot.vy-=2*dot*normal.y;
 const rx=bot.x+bot.vx,ry=bot.y+bot.vy;
 // A reflected proposal may hit a second edge; never advance across it.
 if(safeMotion(world,bot,rx,ry)){bot.x=rx;bot.y=ry;}
}
export function bounce(world:HooverWorld,bot:HooverRobot,memory:RobotMemory):void{if(world.polygon&&world.divider){bounceOnPerimeter(world,bot);}else{const lx=bot.x+Math.sign(bot.vx)*(bot.radius+2),ly=bot.y+Math.sign(bot.vy)*(bot.radius+2);if(lx<bot.left||lx>=bot.right||isCoinEdge(world,lx,bot.y))bot.vx=-bot.vx;if(ly<bot.top||ly>=bot.bottom||isCoinEdge(world,bot.x,ly))bot.vy=-bot.vy;const nx=bot.x+bot.vx,ny=bot.y+bot.vy;if(safeMotion(world,bot,nx,ny)){bot.x=nx;bot.y=ny;}else{bot.vx=-bot.vx;bot.vy=-bot.vy;}}for(const axis of ['vx','vy'] as const){bot[axis]=Math.max(-5,Math.min(5,bot[axis]+(world.random()-.5)*.15));if(Math.abs(bot[axis])<.25)bot[axis]=bot[axis]<0?-.25:.25;}eatPixels(world,bot);const key=Math.floor(bot.y/8)*Math.ceil(world.image.width/8)+Math.floor(bot.x/8),visits=(memory.bounceVisits.get(key)??0)+1;memory.bounceVisits.set(key,visits);bot.memoryCells=memory.bounceVisits.size;if(visits>=6||bot.steps>=90)bot.mode='directed';}
/** Redirect along an exterior-only four-neighbour walk. DFS memory guarantees coverage, rather than relying on random bounces to converge. */
export function directed(world:HooverWorld,bot:HooverRobot,memory:RobotMemory):void{
 const w=world.image.width,bw=bot.right-bot.left;
 if(!memory.depth){const current=Math.floor(bot.y)*w+Math.floor(bot.x);let seed=world.gate[current]===2&&!world.visited[current]?current:-1;while(seed<0&&memory.scan<memory.stack.length){const i=memory.scan++,x=bot.left+i%bw,y=bot.top+Math.floor(i/bw),p=y*w+x;if(world.gate[p]===2&&!world.visited[p]){seed=p;break;}}if(seed<0){bot.mode='idle';return;}const sx=seed%w+.5,sy=Math.floor(seed/w)+.5;if(Math.hypot(sx-bot.x,sy-bot.y)>1.5)bot.redeployments++;memory.stack[memory.depth++]=seed;world.visited[seed]=1;bot.x=sx;bot.y=sy;eatPixels(world,bot);return;}
 const p=memory.stack[memory.depth-1],x=p%w,y=Math.floor(p/w);
 while(world.directions[p]<4){const direction=world.directions[p]++,nx=x+(direction===0?1:direction===1?-1:0),ny=y+(direction===2?1:direction===3?-1:0);if(nx<bot.left||nx>=bot.right||ny<bot.top||ny>=bot.bottom)continue;const next=ny*w+nx;if(world.gate[next]!==2||world.visited[next])continue;world.visited[next]=1;memory.stack[memory.depth++]=next;bot.x=nx+.5;bot.y=ny+.5;eatPixels(world,bot);return;}
 memory.depth--;if(memory.depth){const next=memory.stack[memory.depth-1];bot.x=next%w+.5;bot.y=Math.floor(next/w)+.5;eatPixels(world,bot);}
}
