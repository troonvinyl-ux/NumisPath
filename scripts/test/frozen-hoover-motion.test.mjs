import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {loadPixelHoover} from './support/pixelhoover-loader.mjs';
const sdk=await loadPixelHoover();after(sdk.dispose);
const {FrozenHooverPhysics}=await import(sdk.url('frozenHooverPhysics'));
for(const [name,radius] of [['round',()=>100],['hammered',d=>100+9*Math.sin(d*5)+5*Math.sin(d*11)]]){
 test('swept chassis stays in quadrant and outside '+name+' coin',()=>{
  const w=256,h=256,c={x:128,y:128},rgba=new Uint8ClampedArray(w*h*4);
  const croppedPolygon=Array.from({length:360},(_,i)=>{const d=i*Math.PI/180,r=radius(d);return{x:c.x+r*Math.cos(d),y:c.y+r*Math.sin(d)}});
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const dx=x-c.x,dy=y-c.y;if(Math.hypot(dx,dy)<=radius(Math.atan2(dy,dx)))rgba.set([120,90,60,255],(y*w+x)*4);
  }
  const before=rgba.slice(),sim=new FrozenHooverPhysics({imageId:name,width:w,height:h,rgba,croppedPolygon,croppedCentroid:c});
  assert.equal(sim.bots.length,4);let checks=0;
  for(let f=0;f<600;f++)sim.advance(1/60,f%30?132:480,bot=>{
   assert(sim.isClear(bot.quadrant,bot.radius,bot.x,bot.y,bot.x,bot.y));
   for(let y=Math.ceil(bot.y-bot.radius);y<Math.floor(bot.y+bot.radius);y++)for(let x=Math.ceil(bot.x-bot.radius);x<Math.floor(bot.x+bot.radius);x++)assert.equal(rgba[(y*w+x)*4+3],0);
   checks++;
  });
  assert(checks>1000);assert.deepEqual(rgba,before);
 });
}
