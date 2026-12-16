import { rasterPng } from '@/lib/numisedgeInput';
import { centreHoover, isolateHoover, whiteHoover } from '@/lib/pixelhoover/render';
import type { HooverArtifact, HooverRaster } from '@/lib/pixelhoover/types';
export function saveHooverBlob(blob:Blob,name:string):void{const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=name;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);}
export async function hooverArtifacts(image:HooverRaster,mask:Uint8Array):Promise<HooverArtifact[]>{
 const artifacts:HooverArtifact[]=[];const add=async(id:HooverArtifact['id'],label:string,raster:HooverRaster)=>{const blob=await rasterPng(raster);artifacts.push({id,label,blob,url:URL.createObjectURL(blob),width:raster.width,height:raster.height});};
 const isolated=isolateHoover(image,mask);
 // Encode sequentially; main-thread canvas also supports browsers without worker PNG canvas support.
 try{await add('transparent','Full-resolution transparent PNG',isolated);const centred=centreHoover(isolated);await add('centred','Cropped and centred transparent PNG',centred);await add('white','Cropped and centred white canvas',whiteHoover(centred));return artifacts;}
 catch(error){for(const artifact of artifacts)URL.revokeObjectURL(artifact.url);throw error;}
}
