import type { Raster, DiagnosticImage } from './types';
export function validateRaster(image:Raster):void {
 if(!Number.isInteger(image.width)||!Number.isInteger(image.height)||image.width<16||image.height<16||image.width*image.height>2_000_000||image.data.length!==image.width*image.height*4)throw new Error('Engine requires a 16+ pixel RGBA raster, at most 2 million pixels.');
 for(let i=3;i<image.data.length;i+=4)if(image.data[i]!==255)throw new Error('Source must be opaque. Composite transparent sources explicitly before testing.');
}
export function luminance(image:Raster):Float32Array {
 const out=new Float32Array(image.width*image.height);
 for(let i=0;i<out.length;i++)out[i]=.2126*image.data[i*4]+.7152*image.data[i*4+1]+.0722*image.data[i*4+2];return out;
}
export function lab(image:Raster):Float32Array {
 const out=new Float32Array(image.width*image.height*3),linear=(v:number)=>{v/=255;return v>.04045?((v+.055)/1.055)**2.4:v/12.92;};
 const f=(v:number)=>v>.008856?Math.cbrt(v):7.787*v+16/116;
 for(let i=0;i<image.width*image.height;i++){
  const r=linear(image.data[i*4]),g=linear(image.data[i*4+1]),b=linear(image.data[i*4+2]);
  const x=f((.4124564*r+.3575761*g+.1804375*b)/.95047),y=f(.2126729*r+.7151522*g+.072175*b),z=f((.0193339*r+.119192*g+.9503041*b)/1.08883);
  out[i*3]=116*y-16;out[i*3+1]=500*(x-y);out[i*3+2]=200*(y-z);
 }return out;
}
export const distance=(a:ArrayLike<number>,i:number,b:ArrayLike<number>,j:number)=>Math.hypot(a[i]-b[j],a[i+1]-b[j+1],a[i+2]-b[j+2]);
export function perimeter(image:Raster,fraction=.04):number[] {
 const {width:w,height:h}=image,band=Math.max(1,Math.floor(Math.min(w,h)*fraction)),out:number[]=[];
 const stride=Math.max(1,Math.floor(Math.sqrt(w*h/5000)));
 for(let y=0;y<h;y+=stride)for(let x=0;x<w;x+=stride)if(x<band||y<band||x>=w-band||y>=h-band)out.push(y*w+x);return out;
}
export function heat(image:Raster,values:ArrayLike<number>,id:string,label:string,maximum?:number):DiagnosticImage {
 let max=maximum??0;if(!maximum)for(let i=0;i<values.length;i++)max=Math.max(max,values[i]);
 const data=new Uint8ClampedArray(image.width*image.height*4);
 for(let i=0;i<values.length;i++){const v=Math.min(1,Math.max(0,values[i]/(max||1)));data.set([255*v,210*v*v,255*(1-v),255],i*4);}
 return {id,label,width:image.width,height:image.height,data};
}
export function binary(image:Raster,mask:ArrayLike<number>,id:string,label:string):DiagnosticImage {
 const data=new Uint8ClampedArray(image.width*image.height*4);for(let i=0;i<mask.length;i++){const v=mask[i]?255:0;data.set([v,v,v,255],i*4);}return {id,label,width:image.width,height:image.height,data};
}
export function markers(image:Raster,indices:number[],id:string,label:string):DiagnosticImage {
 const data=image.data.slice();for(const i of indices){const x=i%image.width,y=Math.floor(i/image.width);for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)if(x+dx>=0&&y+dy>=0&&x+dx<image.width&&y+dy<image.height)data.set([255,80,40,255],((y+dy)*image.width+x+dx)*4);}
 return {...image,data,id,label};
}
