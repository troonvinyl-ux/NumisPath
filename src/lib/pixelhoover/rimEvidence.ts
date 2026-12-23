import { borderLab, rgbLab } from '@/lib/pixelhoover/lab';
import type { Point, RawImageBuffer } from '@/lib/pixelhoover/removeCoinBackground';
export interface RimEvidence { width:number; height:number; scaleX:number; scaleY:number; score:(center:Point,radius:number,angle:number)=>number }
/** Bounded analysis only. Colour and alpha in the original raster are never changed. */
export function createRimEvidence(image:RawImageBuffer):RimEvidence {
 const scale=Math.min(1,384/Math.max(image.width,image.height)),width=Math.round(image.width*scale),height=Math.round(image.height*scale);
 const scaleX=image.width/width,scaleY=image.height/height,channels=new Float32Array(width*height*3),background=borderLab(image);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const sx=Math.min(image.width-1,Math.floor((x+.5)*scaleX)),sy=Math.min(image.height-1,Math.floor((y+.5)*scaleY)),p=(sy*image.width+sx)*4;
  const c=rgbLab(image.data[p],image.data[p+1],image.data[p+2]),q=(y*width+x)*3;channels[q]=c.l;channels[q+1]=c.a;channels[q+2]=c.b;
 }
 const sample=(x:number,y:number,c:number):number=>{
  const xx=Math.max(0,Math.min(width-1.001,x)),yy=Math.max(0,Math.min(height-1.001,y)),ix=Math.floor(xx),iy=Math.floor(yy),fx=xx-ix,fy=yy-iy,q=(iy*width+ix)*3+c;
  return (channels[q]*(1-fx)+channels[q+3]*fx)*(1-fy)+(channels[q+width*3]*(1-fx)+channels[q+width*3+3]*fx)*fy;
 };
 const score=(center:Point,r:number,angle:number):number=>{
  const ux=Math.cos(angle),uy=Math.sin(angle);
  if(r<8||center.x+ux*(r+7)<1||center.y+uy*(r+7)<1||center.x+ux*(r+7)>width-2||center.y+uy*(r+7)>height-2)return 0;
  const at=(offset:number,c:number)=>sample(center.x+ux*(r+offset),center.y+uy*(r+offset),c);
  const inner=[0,1,2].map(c=>(at(-2,c)+at(-3,c)+at(-4,c))/3),outer=[0,1,2].map(c=>(at(3,c)+at(5,c)+at(7,c))/3);
  // Chroma is not fooled by the brightness-only edge of a cast shadow on tan paper.
  const ci=Math.hypot(inner[1]-background.a,inner[2]-background.b),co=Math.hypot(outer[1]-background.a,outer[2]-background.b);
  const di=Math.hypot((inner[0]-background.l)*.65,ci*1.5),doo=Math.hypot((outer[0]-background.l)*.65,co*1.5);
  const contrast=Math.hypot((inner[0]-outer[0])*.65,(inner[1]-outer[1])*1.5,(inner[2]-outer[2])*1.5);
  const material=Math.max(ci-co,(di-doo)*.7);
  // A relief/lettering edge has metal on BOTH sides, and is not an exterior rim.
  if(material<3||contrast<5||co>Math.max(7,ci*.55))return 0;
  // Broad material evidence alone is flat across several pixels of rim. A
  // narrow local step locates the transition instead of shaving to that plateau.
  const step=Math.hypot((at(-.75,0)-at(.75,0))*.65,(at(-.75,1)-at(.75,1))*1.5,(at(-.75,2)-at(.75,2))*1.5);
  return Math.min(60,contrast)*Math.min(1,material/10)*Math.min(1,step/Math.max(5,contrast*.6));
 };
 return {width,height,scaleX,scaleY,score};
}
