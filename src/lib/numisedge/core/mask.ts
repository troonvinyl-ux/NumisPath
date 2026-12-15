import type { Bounds, Point } from './types';
export interface Component { indices:number[]; touchesEdge:boolean; containsCentre:boolean }
export function components(mask:Uint8Array,w:number,h:number,target=1):Component[] {
 const seen=new Uint8Array(mask.length),result:Component[]=[],centre=Math.floor(h/2)*w+Math.floor(w/2);
 for(let i=0;i<mask.length;i++)if(!seen[i]&&mask[i]===target){
  const indices=[i];seen[i]=1;let touchesEdge=false,containsCentre=false;
  for(let q=0;q<indices.length;q++){const p=indices[q],x=p%w,y=Math.floor(p/w);touchesEdge ||= x===0||x===w-1||y===0||y===h-1;containsCentre ||= p===centre;
   for(const n of [x>0?p-1:-1,x<w-1?p+1:-1,y>0?p-w:-1,y<h-1?p+w:-1])if(n>=0&&!seen[n]&&mask[n]===target){seen[n]=1;indices.push(n);}
  }result.push({indices,touchesEdge,containsCentre});
 }return result;
}
export function bounds(mask:Uint8Array,w:number,h:number):Bounds|null {
 let left=w,top=h,right=-1,bottom=-1;for(let i=0;i<mask.length;i++)if(mask[i]){const x=i%w,y=Math.floor(i/w);left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}return right<0?null:{left,top,right,bottom};
}
export function keepCentral(mask:Uint8Array,w:number,h:number):Uint8Array {
 const all=components(mask,w,h),best=all.find(c=>c.containsCentre)??all.sort((a,b)=>b.indices.length-a.indices.length)[0],out=new Uint8Array(mask.length);if(best)for(const i of best.indices)out[i]=1;return out;
}
export function fillPolygon(points:Point[],w:number,h:number):Uint8Array {
 const mask=new Uint8Array(w*h);for(let y=0;y<h;y++){
  const intersections:number[]=[];for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];if((a.y>y+.5)!==(b.y>y+.5))intersections.push(a.x+(y+.5-a.y)*(b.x-a.x)/(b.y-a.y));}
  intersections.sort((a,b)=>a-b);for(let j=0;j+1<intersections.length;j+=2)for(let x=Math.max(0,Math.ceil(intersections[j]-.5));x<w&&x+.5<intersections[j+1];x++)mask[y*w+x]=1;
 }return mask;
}
export function boundaryPixels(mask:Uint8Array,w:number,h:number):number[] {
 const out:number[]=[];for(let i=0;i<mask.length;i++)if(mask[i]){const x=i%w,y=Math.floor(i/w);if(!x||!y||x===w-1||y===h-1||!mask[i-1]||!mask[i+1]||!mask[i-w]||!mask[i+w])out.push(i);}return out;
}
