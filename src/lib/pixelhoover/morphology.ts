/** Local equivalents of GaussianBlur, THRESH_OTSU and MORPH_CLOSE; no runtime/API downloads. */
export function gaussian(values:Float32Array,w:number,h:number):Float32Array {
 const kernel=[1,4,6,4,1],tmp=new Float32Array(w*h),out=new Float32Array(w*h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){let sum=0;for(let k=-2;k<=2;k++)sum+=values[y*w+Math.max(0,Math.min(w-1,x+k))]*kernel[k+2];tmp[y*w+x]=sum/16;}
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){let sum=0;for(let k=-2;k<=2;k++)sum+=tmp[Math.max(0,Math.min(h-1,y+k))*w+x]*kernel[k+2];out[y*w+x]=sum/16;}return out;
}
export interface ThresholdMask { mask:Uint8Array; threshold:number; separation:number }
export function otsu(values:Float32Array,range:number):ThresholdMask {
 const hist=new Uint32Array(256),bytes=new Uint8Array(values.length);let total=0;for(let p=0;p<values.length;p++){const v=Math.min(255,Math.round(values[p]/Math.max(range,1)*255));bytes[p]=v;hist[v]++;total+=v;}
 let count=0,sum=0,best=-1,threshold=0;for(let t=0;t<255;t++){count+=hist[t];sum+=t*hist[t];const other=values.length-count;if(!count||!other)continue;const variance=count*other*(sum/count-(total-sum)/other)**2;if(variance>best){best=variance;threshold=t;}}
 let variance=0;const mean=total/values.length;for(let i=0;i<256;i++)variance+=hist[i]*(i-mean)**2;
 return {mask:Uint8Array.from(bytes,v=>v>threshold?1:0),threshold:threshold/255*range,separation:variance?Math.max(0,best)/(values.length*variance):0};
}
export function closeMask(mask:Uint8Array,w:number,h:number):Uint8Array {
 const dilated=new Uint8Array(mask.length),out=new Uint8Array(mask.length);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){let v=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)v|=mask[Math.max(0,Math.min(h-1,y+dy))*w+Math.max(0,Math.min(w-1,x+dx))];dilated[y*w+x]=v;}
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){let v=1;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)v&=dilated[Math.max(0,Math.min(h-1,y+dy))*w+Math.max(0,Math.min(w-1,x+dx))];out[y*w+x]=v;}return out;
}
/** RETR_EXTERNAL semantics: fill enclosed highlights/shadows, not genuine exterior-connected chips. */
export function fillEnclosed(mask:Uint8Array,w:number,h:number):Uint8Array {
 const seen=new Uint8Array(w*h),queue=new Int32Array(w*h);let head=0,tail=0;const add=(p:number)=>{if(mask[p]||seen[p])return;seen[p]=1;queue[tail++]=p;};
 for(let x=0;x<w;x++){add(x);add((h-1)*w+x);}for(let y=0;y<h;y++){add(y*w);add(y*w+w-1);}while(head<tail){const p=queue[head++],x=p%w,y=Math.floor(p/w);if(x)add(p-1);if(x+1<w)add(p+1);if(y)add(p-w);if(y+1<h)add(p+w);}return Uint8Array.from(seen,v=>v?0:1);
}

/** Bounded, additive closing of a provisional foreground mask. A square kernel
 * bridges narrow breaks without imposing a circle or spanning wider notches.
 * Each separable pass is O(width * height), including for large radii. */
export function bridgePerimeter(mask:Uint8Array,w:number,h:number):{mask:Uint8Array;radius:number;added:number} {
 let left=w,right=-1,top=h,bottom=-1,area=0;
 for(let p=0;p<mask.length;p++)if(mask[p]){const x=p%w,y=Math.floor(p/w);left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);area++;}
 if(!area)return {mask:mask.slice(),radius:0,added:0};
 const radius=Math.max(1,Math.min(32,Math.round(Math.min(right-left+1,bottom-top+1)*.04)));
 const window=2*radius+1;
 function pass(input:Uint8Array,vertical:boolean,dilate:boolean):Uint8Array {
  const output=new Uint8Array(input.length),length=vertical?h:w,lines=vertical?w:h,step=vertical?w:1;
  for(let line=0;line<lines;line++){
   const base=vertical?line:line*w;
   let count=0;
   for(let i=-radius;i<=radius;i++)if(i>=0&&i<length)count+=input[base+i*step];
   for(let i=0;i<length;i++){
    output[base+i*step]=dilate?(count>0?1:0):(count===window?1:0);
    const leaving=i-radius,entering=i+radius+1;
    if(leaving>=0)count-=input[base+leaving*step];
    if(entering<length)count+=input[base+entering*step];
   }
  }
  return output;
 }
 const repaired=pass(pass(pass(pass(mask,false,true),true,true),false,false),true,false);
 // Never discard a pixel of the selected component, including near image edges.
 for(let p=0;p<mask.length;p++)repaired[p]|=mask[p];
 const filled=fillEnclosed(repaired,w,h);
 let added=0;for(let p=0;p<mask.length;p++)if(filled[p]&&!mask[p])added++;
 if(added>area*.15)throw new Error('Perimeter bridging would add over 15% of the provisional coin area. Try the original contour method or a clearer photograph.');
 return {mask:filled,radius,added};
}
