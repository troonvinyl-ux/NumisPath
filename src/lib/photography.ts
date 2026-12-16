export interface PhotoEvidence {original:string;white:string;fileName:string;file:File}
export async function decodePhotoUrl(src:string):Promise<HTMLImageElement>{
 return new Promise((resolve,reject)=>{const image=new Image(),timer=setTimeout(()=>{image.onload=null;image.onerror=null;image.src='';reject(new Error('Photograph decoding timed out.'));},15000);image.onload=()=>{clearTimeout(timer);image.onload=null;image.onerror=null;resolve(image);};image.onerror=()=>{clearTimeout(timer);reject(new Error('Browser could not decode this photograph. Use JPEG, PNG or WebP.'));};image.src=src;});
}
export async function prepareOriginal(file:File):Promise<PhotoEvidence>{
 if(!file.size||file.size>20*1024*1024)throw new Error('Choose a photograph up to 20 MB.');
 const original=URL.createObjectURL(file);
 try{const image=await decodePhotoUrl(original);if(image.naturalWidth<64||image.naturalHeight<64||image.naturalWidth*image.naturalHeight>13_000_000)throw new Error('Use a photograph at least 64 pixels per side and no larger than 13 megapixels.');const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=1200;const ctx=canvas.getContext('2d',{alpha:true});if(!ctx)throw new Error('Browser canvas unavailable');ctx.fillStyle='white';ctx.fillRect(0,0,1200,1200);const scale=Math.min(1080/image.naturalWidth,1080/image.naturalHeight),w=image.naturalWidth*scale,h=image.naturalHeight*scale;ctx.drawImage(image,(1200-w)/2,(1200-h)/2,w,h);return {original,white:canvas.toDataURL('image/png'),fileName:file.name,file};}catch(error){URL.revokeObjectURL(original);throw error;}
}
export async function identificationPhoto(photo:PhotoEvidence):Promise<string>{
 const image=await decodePhotoUrl(photo.original),canvas=document.createElement('canvas'),scale=Math.min(1,1200/Math.max(image.naturalWidth,image.naturalHeight));canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Image canvas unavailable');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);return canvas.toDataURL('image/jpeg',0.87);
}
export async function combinePhotos(a:PhotoEvidence,b:PhotoEvidence,prepared:readonly (string|undefined)[]=[]):Promise<string>{
 const images=await Promise.all([prepared[0]??a.white,prepared[1]??b.white].map(decodePhotoUrl)),canvas=document.createElement('canvas');canvas.width=2400;canvas.height=1200;const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Canvas unavailable');ctx.fillStyle='white';ctx.fillRect(0,0,2400,1200);images.forEach((image,i)=>ctx.drawImage(image,i*1200,0,1200,1200));return canvas.toDataURL('image/png');
}
