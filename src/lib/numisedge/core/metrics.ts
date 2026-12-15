import type { Accuracy } from './types';
import { boundaryPixels } from './mask';
/** Boundary F1: both boundaries must be within a Euclidean pixel tolerance. */
export function accuracy(actual:Uint8Array,truth:Uint8Array,w:number,h:number,tolerance=2):Accuracy {
 if(actual.length!==w*h||truth.length!==w*h)throw new Error('Truth dimensions differ from tested mask.');
 let tp=0,fp=0,fn=0;for(let i=0;i<actual.length;i++){if(actual[i]&&truth[i])tp++;else if(actual[i])fp++;else if(truth[i])fn++;}
 const a=boundaryPixels(actual,w,h),b=boundaryPixels(truth,w,h),bm=new Uint8Array(w*h),am=new Uint8Array(w*h);for(const i of a)am[i]=1;for(const i of b)bm[i]=1;
 const fraction=(list:number[],map:Uint8Array)=>{let hit=0;for(const i of list){const x=i%w,y=Math.floor(i/w);let found=false;for(let dy=-tolerance;dy<=tolerance&&!found;dy++)for(let dx=-tolerance;dx<=tolerance;dx++)if(dx*dx+dy*dy<=tolerance*tolerance&&x+dx>=0&&y+dy>=0&&x+dx<w&&y+dy<h&&map[(y+dy)*w+x+dx]){found=true;break;}if(found)hit++;}return list.length?hit/list.length:0;};
 const bp=fraction(a,bm),br=fraction(b,am);
 return {iou:tp+fp+fn?tp/(tp+fp+fn):0,dice:2*tp+fp+fn?2*tp/(2*tp+fp+fn):0,precision:tp+fp?tp/(tp+fp):0,recall:tp+fn?tp/(tp+fn):0,falsePositive:fp,falseNegative:fn,boundaryAccuracy:bp+br?2*bp*br/(bp+br):0,boundaryTolerancePx:tolerance};
}
