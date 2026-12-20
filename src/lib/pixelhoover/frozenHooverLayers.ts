import type {ExactCutoutResult} from './frozenCoinEngine';
import type {FrozenHooverPhysics,HooverBot} from './frozenHooverPhysics';
export function seedExteriorDust(ctx:CanvasRenderingContext2D,sim:FrozenHooverPhysics,w:number,h:number){
 const particles=ctx.createImageData(w,h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const k=y*w+x;
  if(!sim.protectedMask[k]&&((Math.floor(x/3)*7+Math.floor(y/3)*13)%5===0)&&x%3<2&&y%3<2){particles.data[4*k]=180;particles.data[4*k+1]=190;particles.data[4*k+2]=205;particles.data[4*k+3]=68;}
 }
 ctx.putImageData(particles,0,0);
}
export function paintExteriorGuides(ctx:CanvasRenderingContext2D,sim:FrozenHooverPhysics,w:number,h:number){
 const g=ctx.createImageData(w,h),c=sim.center;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x;if(!sim.protectedMask[i]&&((x===Math.floor(c.x)&&y%8<4)||(y===Math.floor(c.y)&&x%8<4))){g.data[4*i]=148;g.data[4*i+1]=163;g.data[4*i+2]=184;g.data[4*i+3]=95;}
 }
 ctx.putImageData(g,0,0);
}
export function eraseExteriorDust(ctx:CanvasRenderingContext2D,bot:HooverBot){
 const r=bot.radius;ctx.clearRect(Math.floor(bot.x-r),Math.floor(bot.y-r),Math.ceil(bot.x+r)-Math.floor(bot.x-r),Math.ceil(bot.y+r)-Math.floor(bot.y-r));
}
export function drawHooverSprites(ctx:CanvasRenderingContext2D,sim:FrozenHooverPhysics){
 for(const bot of sim.bots){
  const x=Math.ceil(bot.x-bot.radius),y=Math.ceil(bot.y-bot.radius),right=Math.floor(bot.x+bot.radius),bottom=Math.floor(bot.y+bot.radius);
  ctx.fillStyle='#1e293b';ctx.fillRect(x,y,right-x,bottom-y);ctx.strokeStyle='#38bdf8';ctx.lineWidth=1;ctx.strokeRect(x+.5,y+.5,right-x-1,bottom-y-1);ctx.fillStyle='#22c55e';ctx.fillRect(Math.floor(bot.x)-1,y+2,2,2);
 }
}
export function drawDiagnosticFence(ctx:CanvasRenderingContext2D,cutout:ExactCutoutResult){
 const poly=cutout.croppedPolygon;
 ctx.strokeStyle='#00ff66';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(poly[0].x,poly[0].y);for(const p of poly.slice(1))ctx.lineTo(p.x,p.y);ctx.closePath();ctx.stroke();
}
