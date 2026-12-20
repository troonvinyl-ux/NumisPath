import { useEffect,useRef } from 'react';
import type { ExactCutoutResult } from '../lib/pixelhoover/frozenCoinEngine';
import { FrozenHooverPhysics } from '../lib/pixelhoover/frozenHooverPhysics';
import {seedExteriorDust,paintExteriorGuides,eraseExteriorDust,drawHooverSprites,drawDiagnosticFence} from '../lib/pixelhoover/frozenHooverLayers';
import './pixel-hoover-frozen.css';
export interface PixelHooverCanvasProps {
 cutout:ExactCutoutResult;backdrop?:'transparent'|'dark'|'light';showFenceOverlay?:boolean;isRunning?:boolean;speed?:number;animate?:boolean;
}
export function paintExactCutout(canvas:HTMLCanvasElement,cutout:ExactCutoutResult){
 canvas.width=cutout.width;canvas.height=cutout.height;
 const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Coin canvas unavailable.');
 const data=ctx.createImageData(cutout.width,cutout.height);data.data.set(cutout.rgba);ctx.putImageData(data,0,0);ctx.imageSmoothingEnabled=false;
}
export async function exportExactCutoutBlob(cutout:ExactCutoutResult):Promise<Blob>{
 const canvas=document.createElement('canvas');paintExactCutout(canvas,cutout);
 // Browser WebP quality=1 does NOT guarantee lossless RGB; use PNG.
 return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('PNG export failed.')),'image/png'));
}
export function PixelHooverCanvas({cutout,backdrop='dark',showFenceOverlay=false,isRunning=true,speed=132,animate=true}:PixelHooverCanvasProps){
 const coin=useRef<HTMLCanvasElement>(null),dust=useRef<HTMLCanvasElement>(null),sprites=useRef<HTMLCanvasElement>(null),controls=useRef({isRunning,speed,showFenceOverlay});
 useEffect(()=>{controls.current={isRunning,speed,showFenceOverlay};},[isRunning,speed,showFenceOverlay]);
 useEffect(()=>{if(coin.current)paintExactCutout(coin.current,cutout);},[cutout]);
 useEffect(()=>{
  if(!animate||!dust.current||!sprites.current)return;
  const {width:w,height:h}=cutout;
  const d=dust.current,s=sprites.current;d.width=s.width=w;d.height=s.height=h;
  const dc=d.getContext('2d')!,sc=s.getContext('2d')!,sim=new FrozenHooverPhysics(cutout);
  seedExteriorDust(dc,sim,w,h);
  // Dividers are clipped to the exterior once. The intentional diagnostic fence
  // is a separate optional overlay and is never exported.
  const guides=document.createElement('canvas');guides.width=w;guides.height=h;
  paintExteriorGuides(guides.getContext('2d')!,sim,w,h);
  let frame=0,last=0;
  const tick=(now:number)=>{
   const time=last?(now-last)/1000:0;last=now;
   const {isRunning:running,speed:pace,showFenceOverlay:fence}=controls.current;
   if(running)sim.advance(time,pace,bot=>eraseExteriorDust(dc,bot));
   sc.clearRect(0,0,w,h);sc.drawImage(guides,0,0);drawHooverSprites(sc,sim);
   if(fence)drawDiagnosticFence(sc,cutout);
   s.dataset.bots=String(sim.bots.length);
   frame=requestAnimationFrame(tick);
  };
  frame=requestAnimationFrame(tick);
  return ()=>{cancelAnimationFrame(frame);dc.clearRect(0,0,w,h);sc.clearRect(0,0,w,h);};
 },[cutout,animate]);
 return <div className={'fh-canvas fh-'+backdrop} style={{aspectRatio:cutout.width+'/'+cutout.height}}>
  <canvas ref={coin} data-layer="coin" aria-label="Exact RGB coin cutout"/>
  {animate&&<><canvas ref={dust} data-layer="dust" aria-hidden="true"/><canvas ref={sprites} data-layer="sprites" aria-hidden="true"/></>}
 </div>;
}
