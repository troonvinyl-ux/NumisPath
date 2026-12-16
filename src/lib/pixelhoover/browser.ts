import { rasterPng } from '@/lib/numisedgeInput';
import { centreHoover, isolateHoover, whiteHoover } from '@/lib/pixelhoover/render';
import type { HooverArtifact, HooverRaster } from '@/lib/pixelhoover/types';
export function saveHooverBlob(blob:Blob,name:string):void{const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=name;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);}
/** Binary polygon/removal mask on a clean alpha canvas; source-in never fills the transparent background. */
async function maskedPng(image:HooverRaster,mask:Uint8Array):Promise<Blob>{
 const source=document.createElement('canvas'),canvas=document.createElement('canvas');source.width=canvas.width=image.width;source.height=canvas.height=image.height;
 const src=source.getContext('2d',{alpha:true}),ctx=canvas.getContext('2d',{alpha:true});if(!src||!ctx)throw new Error('Transparent PNG canvas unavailable.');
 const original=src.createImageData(image.width,image.height);original.data.set(image.data);src.putImageData(original,0,0);const alpha=ctx.createImageData(image.width,image.height);
 for(let p=0;p<mask.length;p++)if(!mask[p]){alpha.data[p*4]=alpha.data[p*4+1]=alpha.data[p*4+2]=255;alpha.data[p*4+3]=255;}ctx.putImageData(alpha,0,0);ctx.globalCompositeOperation='source-in';ctx.drawImage(source,0,0);ctx.globalCompositeOperation='source-over';
 return new Promise((resolve,reject)=>canvas.toBlob(blob=>{source.width=canvas.width=source.height=canvas.height=1;if(blob)resolve(blob);else reject(new Error('Transparent PNG encoding failed.'));},'image/png'));
}
export async function hooverArtifacts(image:HooverRaster,mask:Uint8Array):Promise<HooverArtifact[]>{
 const artifacts:HooverArtifact[]=[];const add=async(id:HooverArtifact['id'],label:string,raster:HooverRaster)=>{const blob=id==='transparent'?await maskedPng(image,mask):await rasterPng(raster);artifacts.push({id,label,blob,url:URL.createObjectURL(blob),width:raster.width,height:raster.height});};
 const isolated=isolateHoover(image,mask);
 // Encode sequentially; main-thread canvas also supports browsers without worker PNG canvas support.
 try{await add('transparent','Full-resolution transparent PNG',isolated);const centred=centreHoover(isolated);await add('centred','Cropped and centred transparent PNG',centred);await add('white','Cropped and centred white canvas',whiteHoover(centred));return artifacts;}
 catch(error){for(const artifact of artifacts)URL.revokeObjectURL(artifact.url);throw error;}
}
