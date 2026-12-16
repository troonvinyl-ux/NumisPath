import { gaussian } from '@/lib/pixelhoover/morphology';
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

export interface ProtectedSignal extends LabDifference {
 colour:Float32Array; edge:Float32Array; shadowSuppressed:number;
}
/** LAB absolute background difference plus Sobel rim evidence. All operations
 * are on analysis buffers, never on the photograph. Edge evidence only helps
 * pixels with some original contrast, avoiding a symmetric exterior halo. */
export function protectedForegroundSignal(image:HooverRaster,background:LabColour):ProtectedSignal {
 const scale=Math.min(1,1024/Math.max(image.width,image.height)),width=Math.max(1,Math.round(image.width*scale)),height=Math.max(1,Math.round(image.height*scale)),n=width*height;
 const light=new Float32Array(n),a=new Float32Array(n),b=new Float32Array(n),raw=new Float32Array(n),opaque=new Uint8Array(n);
 let peak=0;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const sx=Math.min(image.width-1,Math.floor((x+.5)*image.width/width)),sy=Math.min(image.height-1,Math.floor((y+.5)*image.height/height)),i=(sy*image.width+sx)*4,p=y*width+x;
  const c=image.data[i+3]?rgbLab(image.data[i],image.data[i+1],image.data[i+2]):background;
  light[p]=c.l;a[p]=c.a;b[p]=c.b;opaque[p]=image.data[i+3]?1:0;
  raw[p]=Math.hypot(c.l-background.l,c.a-background.a,c.b-background.b);peak=Math.max(peak,raw[p]);
 }
 const colour=new Float32Array(n),edge=new Float32Array(n);
 let shadowSuppressed=0;
 // Normalise Sobel to the magnitude of a one-pixel step. Use LAB gradients
 // rather than luminance alone, so coloured patina also supplies rim evidence.
 function sobel(channel:Float32Array,x:number,y:number):number{
  const left=Math.max(0,x-1),right=Math.min(width-1,x+1),top=Math.max(0,y-1)*width,middle=y*width,bottom=Math.min(height-1,y+1)*width;
  const gx=channel[top+right]+2*channel[middle+right]+channel[bottom+right]-channel[top+left]-2*channel[middle+left]-channel[bottom+left];
  const gy=channel[bottom+left]+2*channel[bottom+x]+channel[bottom+right]-channel[top+left]-2*channel[top+x]-channel[top+right];
  return (gx*gx+gy*gy)/16;
 }
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const p=y*width+x;if(!opaque[p])continue;
  const gradient=Math.sqrt(sobel(light,x,y)+sobel(a,x,y)+sobel(b,x,y));
  const chroma=Math.hypot(a[p]-background.a,b[p]-background.b),darkening=background.l-light[p];
  // A shallow, neutral, slowly varying darkening is plausible cast shadow.
  // Retain sharp steps, chromatic detail and deep darkening as evidence.
  const shadow=chroma<=4.5&&darkening>1.5&&darkening<=28&&gradient<5.5;
  if(shadow)shadowSuppressed++;
  colour[p]=shadow?raw[p]*.12:raw[p];
  edge[p]=!shadow&&raw[p]>=2?Math.min(peak,gradient*2.6):0;
 }
 const smoothed=gaussian(colour,width,height),values=new Float32Array(n);
 let range=0;
 for(let p=0;p<n;p++){
  // Keep exactly background-coloured exterior pixels out of the Sobel halo.
  // An actual identical-colour gap must be repaired by the closed perimeter.
  values[p]=opaque[p]&&raw[p]>=2?Math.max(smoothed[p],edge[p]):0;
  range=Math.max(range,values[p]);
 }
 return {width,height,values,scaleX:image.width/width,scaleY:image.height/height,range,colour:smoothed,edge,shadowSuppressed};
}
