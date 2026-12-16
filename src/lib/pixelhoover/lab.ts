import type { HooverRaster } from '@/lib/pixelhoover/types';
export interface LabColour { l:number; a:number; b:number }
const LINEAR=Float64Array.from({length:256},(_,i)=>{const v=i/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});
const pivot=(v:number)=>v>.008856?Math.cbrt(v):7.787*v+16/116;
/** sRGB -> CIE LAB (D65); analysis only, never written back into the photograph. */
export function rgbLab(r:number,g:number,b:number):LabColour {const rr=LINEAR[r],gg=LINEAR[g],bb=LINEAR[b],x=pivot((rr*.4124564+gg*.3575761+bb*.1804375)/.95047),y=pivot(rr*.2126729+gg*.7151522+bb*.072175),z=pivot((rr*.0193339+gg*.119192+bb*.9503041)/1.08883);return {l:116*y-16,a:500*(x-y),b:200*(y-z)};}
export function borderLab(image:HooverRaster):LabColour {
 const {width:w,height:h,data}=image,border=Math.min(10,Math.floor(Math.min(w,h)/4)),hist=[new Uint32Array(256),new Uint32Array(256),new Uint32Array(256)];let count=0;
 const add=(x:number,y:number)=>{const i=(y*w+x)*4;if(!data[i+3])return;const c=rgbLab(data[i],data[i+1],data[i+2]);hist[0][Math.max(0,Math.min(255,Math.round(c.l*2.55)))]++;hist[1][Math.max(0,Math.min(255,Math.round(c.a+128)))]++;hist[2][Math.max(0,Math.min(255,Math.round(c.b+128)))]++;count++;};
 for(let y=0;y<h;y++)if(y<border||y>=h-border){for(let x=0;x<w;x++)add(x,y);}else{for(let x=0;x<border;x++){add(x,y);add(w-1-x,y);}}
 if(!count)return {l:0,a:0,b:0};const median=(values:Uint32Array)=>{let sum=0;for(let i=0;i<256;i++){sum+=values[i];if(sum>=count/2)return i;}return 0;};return {l:median(hist[0])/2.55,a:median(hist[1])-128,b:median(hist[2])-128};
}
export interface LabDifference { width:number; height:number; values:Float32Array; scaleX:number; scaleY:number; range:number }
export function labDifference(image:HooverRaster,background:LabColour):LabDifference {
 const scale=Math.min(1,1024/Math.max(image.width,image.height)),width=Math.max(1,Math.round(image.width*scale)),height=Math.max(1,Math.round(image.height*scale)),values=new Float32Array(width*height);let range=0;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){const sx=Math.min(image.width-1,Math.floor((x+.5)*image.width/width)),sy=Math.min(image.height-1,Math.floor((y+.5)*image.height/height)),i=(sy*image.width+sx)*4,c=rgbLab(image.data[i],image.data[i+1],image.data[i+2]),distance=image.data[i+3]?Math.hypot(c.l-background.l,c.a-background.a,c.b-background.b):0;values[y*width+x]=distance;range=Math.max(range,distance);}
 return {width,height,values,scaleX:image.width/width,scaleY:image.height/height,range};
}
