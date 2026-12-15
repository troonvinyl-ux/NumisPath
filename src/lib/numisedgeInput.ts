import type { Raster } from '@/lib/numisedge';
import type { LabSource } from '@/types/numisedgeLab';
import { syntheticFixture } from '@/lib/numisedge/fixtures/synthetic';
import { controlFor } from '@/pages/studio/samples';
export async function decodeRaster(blob:Blob,signal:AbortSignal):Promise<Raster> {
 if(blob.size>20*1024*1024)throw new Error('Choose an image of 20 MB or less.');
 const url=URL.createObjectURL(blob);const image=new Image();
 try{await new Promise<void>((resolve,reject)=>{const done=()=>{clearTimeout(timer);signal.removeEventListener('abort',abort);image.onload=null;image.onerror=null;};const abort=()=>{done();image.src='';reject(new Error('Image loading cancelled.'));};const timer=setTimeout(()=>{done();reject(new Error('Image decoding timed out.'));},15000);image.onload=()=>{done();resolve();};image.onerror=()=>{done();reject(new Error('Browser cannot decode this image. Use JPEG, PNG or WebP.'));};signal.addEventListener('abort',abort,{once:true});if(signal.aborted)abort();else image.src=url;});
  const w=image.naturalWidth,h=image.naturalHeight;if(w<16||h<16||w*h>24_000_000)throw new Error('Use a photograph of at least 16 pixels per side and at most 24 megapixels.');
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw new Error('Image canvas unavailable.');ctx.drawImage(image,0,0);const raster=ctx.getImageData(0,0,w,h);canvas.width=1;canvas.height=1;return {width:w,height:h,data:raster.data};
 }finally{URL.revokeObjectURL(url);}
}
export function normaliseRaster(image:Raster,side:number):Raster {
 const scale=Math.min(1,side/Math.max(image.width,image.height));if(scale===1)return {width:image.width,height:image.height,data:image.data.slice()};
 const source=document.createElement('canvas');source.width=image.width;source.height=image.height;const sourceCtx=source.getContext('2d');if(!sourceCtx)throw new Error('Canvas unavailable.');const pixels=sourceCtx.createImageData(image.width,image.height);pixels.data.set(image.data);sourceCtx.putImageData(pixels,0,0);
 const target=document.createElement('canvas');target.width=Math.max(16,Math.round(image.width*scale));target.height=Math.max(16,Math.round(image.height*scale));const ctx=target.getContext('2d',{willReadFrequently:true});if(!ctx)throw new Error('Canvas unavailable.');ctx.drawImage(source,0,0,target.width,target.height);const result=ctx.getImageData(0,0,target.width,target.height);source.width=target.width=1;source.height=target.height=1;return {width:result.width,height:result.height,data:result.data};
}
export async function rasterPng(image:Raster):Promise<Blob> {
 const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;const ctx=canvas.getContext('2d');if(!ctx)throw new Error('PNG canvas unavailable.');const pixels=ctx.createImageData(image.width,image.height);pixels.data.set(image.data);ctx.putImageData(pixels,0,0);
 return new Promise((resolve,reject)=>canvas.toBlob(blob=>{canvas.width=canvas.height=1;if(blob)resolve(blob);else reject(new Error('PNG encoding failed.'));},'image/png'));
}
async function fetchImage(url:string,signal:AbortSignal):Promise<Blob> {const response=await fetch(url,{cache:'no-store',signal});if(!response.ok||!response.headers.get('content-type')?.startsWith('image/'))throw new Error('Fixture unavailable: '+url);return response.blob();}
export async function loadLabSource(id:string,file:File|undefined,resolution:number,signal:AbortSignal):Promise<LabSource> {
 const start=performance.now();let image:Raster,truth:Uint8Array|undefined,name=id,provenance='Real photograph; no verified ground truth';
 if(!file&&id.startsWith('synthetic:')){const fixture=syntheticFixture(id.slice(10));image=fixture.image;truth=fixture.truth;provenance='Exact independent geometric ground truth';}
 else {image=await decodeRaster(file??await fetchImage('/studio/samples/'+id+(controlFor(id)?'.png':'.jpg'),signal),signal);name=file?.name??id;
  if(!file&&controlFor(id)){const response=await fetch('/studio/samples/control-manifest.json',{cache:'no-store',signal});if(!response.ok)throw new Error('Control manifest unavailable.');const manifest=await response.json() as {id:string;bounds:{left:number;right:number;top:number;bottom:number}}[];const entry=manifest.find(c=>c.id===id);if(!entry)throw new Error('Control metadata missing.');const golden=await decodeRaster(await fetchImage('/studio/samples/'+id+'.expected.png',signal),signal);truth=new Uint8Array(image.width*image.height);const b=entry.bounds,ox=Math.floor((golden.width-(b.right-b.left+1))/2),oy=Math.floor((golden.height-(b.bottom-b.top+1))/2);for(let y=0;y<golden.height;y++)for(let x=0;x<golden.width;x++)if(golden.data[(y*golden.width+x)*4+3]){const sx=x-ox+b.left,sy=y-oy+b.top;if(sx>=0&&sy>=0&&sx<image.width&&sy<image.height)truth[sy*image.width+sx]=1;}provenance='Existing independently generated control PNG';}
 }
 const processing=normaliseRaster(image,resolution),decodingMs=performance.now()-start,originalUrl=URL.createObjectURL(await rasterPng(image));return {name,image,processing,originalUrl,truth,truthVerified:!!truth,provenance,decodingMs};
}
