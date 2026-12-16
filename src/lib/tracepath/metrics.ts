import type { ReferenceAccuracy } from '@/lib/tracepath/types';
export function measureMask(actual:Uint8Array,truth:Uint8Array,w:number,h:number,tolerance=2):ReferenceAccuracy {
 if(actual.length!==w*h||truth.length!==w*h)throw new Error('Reference mask must match the original photograph dimensions.');
 let tp=0,fp=0,fn=0;for(let i=0;i<actual.length;i++){if(actual[i]&&truth[i])tp++;else if(actual[i])fp++;else if(truth[i])fn++;}
 const boundary=(mask:Uint8Array)=>{const out=new Uint8Array(mask.length),indices:number[]=[];for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(mask[i]&&(!x||!y||x===w-1||y===h-1||!mask[i-1]||!mask[i+1]||!mask[i-w]||!mask[i+w])){out[i]=1;indices.push(i);}}return {out,indices};};
 const a=boundary(actual),b=boundary(truth),hits=(indices:number[],target:Uint8Array)=>{let count=0;for(const i of indices){const x=i%w,y=Math.floor(i/w);let found=false;for(let dy=-tolerance;dy<=tolerance&&!found;dy++)for(let dx=-tolerance;dx<=tolerance;dx++)if(dx*dx+dy*dy<=tolerance*tolerance&&x+dx>=0&&x+dx<w&&y+dy>=0&&y+dy<h&&target[(y+dy)*w+x+dx]){found=true;break;}if(found)count++;}return count/Math.max(1,indices.length);};
 return {iou:tp/Math.max(1,tp+fp+fn),precision:tp/Math.max(1,tp+fp),recall:tp/Math.max(1,tp+fn),dice:2*tp/Math.max(1,2*tp+fp+fn),falsePositive:fp,falseNegative:fn,boundaryPrecision:hits(a.indices,b.out),boundaryRecall:hits(b.indices,a.out),tolerance};
}
