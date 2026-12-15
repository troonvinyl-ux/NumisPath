import type { Algorithm } from '../core/types';
import { textureFeatures } from '../core/texture';
import { perimeter, heat, binary, markers } from '../core/image-data';
export const textureSegmentation:Algorithm={id:'texture',version:'1.0.0',run(image,p){
 const {width:w,height:h}=image,features=textureFeatures(image,Math.max(1,Math.round(Number(p.window)*Number(p.descriptorScale)/2))),bg=perimeter(image,Number(p.backgroundArea)),fg:number[]=[];
 const cx=Number(p.foregroundX)*w,cy=Number(p.foregroundY)*h,size=Number(p.foregroundArea)*Math.min(w,h);
 for(let y=Math.max(0,Math.floor(cy-size/2));y<Math.min(h,cy+size/2);y++)for(let x=Math.max(0,Math.floor(cx-size/2));x<Math.min(w,cx+size/2);x++)fg.push(y*w+x);
 const mean=(indices:number[])=>{let v=0,e=0;for(const i of indices){v+=features.variance[i];e+=features.entropy[i];}return [v/Math.max(1,indices.length)/64,e/Math.max(1,indices.length)/3];};
 const background=mean(bg),foreground=mean(fg),separation=Math.hypot(background[0]-foreground[0],background[1]-foreground[1]),mask=new Uint8Array(w*h),classification=new Float32Array(w*h);
 for(let i=0;i<mask.length;i++){const v=features.variance[i]/64,e=features.entropy[i]/3,db=Math.hypot(v-background[0],e-background[1]),df=Math.hypot(v-foreground[0],e-foreground[1]);classification[i]=db/(db+df+1e-9);mask[i]=separation>.015&&df<db&&df<=Number(p.textureTolerance)?1:0;}
 return {mask,confidence:Math.min(1,separation),failed:separation<=.015,warnings:[...(separation<=.015?['Sampled foreground/background textures are indistinguishable.']:[]),'Variance/entropy only. Flat surfaces, sampling contamination and descriptor windows crossing boundaries limit accuracy; no colour fallback.'],diagnostics:[heat(image,features.variance,'variance','Local standard deviation (texture contrast)'),heat(image,features.entropy,'entropy','Local eight-bin Shannon entropy',3),markers(image,bg,'background-samples','Background texture sampling region'),markers(image,fg,'foreground-samples','Foreground texture sampling region'),heat(image,classification,'texture-class','Relative foreground texture affinity',1),binary(image,mask,'initial-mask','Raw texture classification')]};
}};
