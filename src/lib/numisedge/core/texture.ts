import type { Raster } from './types';
import { luminance } from './image-data';
/** Integral local variance and eight-bin Shannon entropy. Neither descriptor includes mean colour. */
export function textureFeatures(image:Raster,radius:number):{variance:Float32Array;entropy:Float32Array} {
 const {width:w,height:h}=image,luma=luminance(image),stride=w+1,size=(w+1)*(h+1),sum=new Float64Array(size),squared=new Float64Array(size),hist=Array.from({length:8},()=>new Uint32Array(size));
 for(let y=1;y<=h;y++)for(let x=1;x<=w;x++){const i=y*stride+x,v=luma[(y-1)*w+x-1],bin=Math.min(7,Math.floor(v/32));sum[i]=v+sum[i-1]+sum[i-stride]-sum[i-stride-1];squared[i]=v*v+squared[i-1]+squared[i-stride]-squared[i-stride-1];for(let b=0;b<8;b++)hist[b][i]=(b===bin?1:0)+hist[b][i-1]+hist[b][i-stride]-hist[b][i-stride-1];}
 const variance=new Float32Array(w*h),entropy=new Float32Array(w*h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const l=Math.max(0,x-radius),r=Math.min(w,x+radius+1),t=Math.max(0,y-radius),b=Math.min(h,y+radius+1),n=(r-l)*(b-t),i=y*w+x;
  const box=(a:ArrayLike<number>)=>a[b*stride+r]-a[t*stride+r]-a[b*stride+l]+a[t*stride+l],mean=box(sum)/n;variance[i]=Math.sqrt(Math.max(0,box(squared)/n-mean*mean));
  for(const channel of hist){const p=box(channel)/n;if(p)entropy[i]-=p*Math.log2(p);}
 }return {variance,entropy};
}
