import type { Algorithm } from '../core/types';
import { lab, distance, heat, binary, markers } from '../core/image-data';
import { backgroundModel, nearest } from '../core/background';
export const backgroundRegionGrowing:Algorithm={id:'region',version:'1.0.0',run(image,p){
 const {width:w,height:h}=image,colours=lab(image),model=backgroundModel(image,colours,.025),background=new Uint8Array(w*h),progress=new Float32Array(w*h),queue=new Int32Array(w*h);
 const seeds:number[]=[],mode=String(p.seeds),cx=Number(p.seedX),cy=Number(p.seedY),protect=Number(p.protection),global=Number(p.globalTolerance),local=Number(p.localTolerance),seedTolerance=Number(p.seedTolerance);
 const protectedPixel=(i:number)=>Math.abs(i%w-w*.5)<w*protect/2&&Math.abs(Math.floor(i/w)-h*.5)<h*protect/2;
 if(mode==='custom')seeds.push(Math.min(h-1,Math.floor(cy*h))*w+Math.min(w-1,Math.floor(cx*w)));
 else if(mode==='corners')seeds.push(0,w-1,(h-1)*w,h*w-1);
 else {for(let x=0;x<w;x++)seeds.push(x,(h-1)*w+x);for(let y=1;y<h-1;y++)seeds.push(y*w,y*w+w-1);}
 let head=0,tail=0;for(const i of seeds)if(!background[i]&&!protectedPixel(i)&&nearest(colours,i,model.centres)<=seedTolerance){background[i]=1;queue[tail++]=i;}
 const acceptedSeeds=Array.from(queue.subarray(0,tail));
 while(head<tail){const i=queue[head++],x=i%w,y=Math.floor(i/w);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
  if(!dx&&!dy||Number(p.connectivity)===4&&dx&&dy||x+dx<0||y+dy<0||x+dx>=w||y+dy>=h)continue;
  const n=(y+dy)*w+x+dx;if(background[n]||protectedPixel(n))continue;
  if(distance(colours,i*3,colours,n*3)<=local&&nearest(colours,n,model.centres)<=global){background[n]=1;queue[tail++]=n;progress[n]=head;}
 }}
 const mask=background.map(v=>v?0:1),count=mask.reduce((s,v)=>s+v,0);
 return {mask,confidence:acceptedSeeds.length&&count?Math.min(1,tail/(w*h)):0,failed:!acceptedSeeds.length,warnings:[...(acceptedSeeds.length?[]:['No seeds met the background criteria.']),'Unreached regions are foreground hypotheses, not proven coin pixels. Protection can retain background.'],diagnostics:[markers(image,acceptedSeeds,'seeds','Accepted background seeds'),heat(image,progress,'growth','Region growth arrival order (zero includes seeds/unreached pixels)'),...[.25,.5,.75].map(f=>binary(image,background.map((v,i)=>v&&progress[i]<=head*f?1:0),'growth-'+f,'Background reached by '+Math.round(f*100)+'% of queue traversal')),binary(image,background,'background','Connected detected background'),binary(image,mask,'initial-mask','Raw remaining foreground')]};
}};
