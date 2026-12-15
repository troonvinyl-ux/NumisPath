import type { Point, Raster, DiagnosticImage } from './types';
/** Oriented pixel-grid boundary; no shape fit, smoothing or guessed missing edges. */
export function contours(mask:Uint8Array,w:number,h:number):{loops:Point[][];valid:boolean} {
 const edges=new Map<number,number[]>(),key=(x:number,y:number)=>y*(w+1)+x;
 const add=(a:number,b:number)=>edges.set(a,[...(edges.get(a)??[]),b]);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(mask[y*w+x]){
  if(y===0||!mask[(y-1)*w+x])add(key(x,y),key(x+1,y));
  if(x===w-1||!mask[y*w+x+1])add(key(x+1,y),key(x+1,y+1));
  if(y===h-1||!mask[(y+1)*w+x])add(key(x+1,y+1),key(x,y+1));
  if(x===0||!mask[y*w+x-1])add(key(x,y+1),key(x,y));
 }
 let valid=[...edges.values()].every(list=>list.length===1);const loops:Point[][]=[];
 while(edges.size){const start=edges.keys().next().value as number;let p=start,closed=false;const loop:Point[]=[],seen=new Set<number>();
  while(!seen.has(p)){seen.add(p);loop.push({x:p%(w+1),y:Math.floor(p/(w+1))});const options=edges.get(p);if(!options?.length)break;const next=options.pop()!;if(!options.length)edges.delete(p);p=next;if(p===start){closed=true;loop.push({...loop[0]});break;}}
  if(!closed)valid=false;loops.push(loop);
 }
 loops.sort((a,b)=>Math.abs(area(b))-Math.abs(area(a)));return {loops,valid};
}
export function area(points:Point[]):number {let a=0;for(let i=1;i<points.length;i++)a+=points[i-1].x*points[i].y-points[i].x*points[i-1].y;return a/2;}
export function overlay(image:Raster,loops:Point[][]):DiagnosticImage {
 const data=image.data.slice();for(const loop of loops)for(let i=1;i<loop.length;i++){
  const a=loop[i-1],b=loop[i],steps=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)));
  for(let s=0;s<=steps;s++){const x=Math.min(image.width-1,Math.max(0,Math.floor(a.x+(b.x-a.x)*s/steps))),y=Math.min(image.height-1,Math.max(0,Math.floor(a.y+(b.y-a.y)*s/steps)));data.set([255,194,40,255],(y*image.width+x)*4);}
 }return {...image,data,id:'boundary',label:'Detected boundary on unchanged source'};
}
