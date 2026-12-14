export interface PhotoEvidence { original:string; white:string; fileName:string;file?:File }
export async function prepareOriginal(file:File):Promise<PhotoEvidence>{
const bitmap=await createImageBitmap(file); const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=1200;
const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Browser canvas unavailable');
ctx.fillStyle='white';ctx.fillRect(0,0,1200,1200);const scale=Math.min(1080/bitmap.width,1080/bitmap.height);const w=bitmap.width*scale,h=bitmap.height*scale;
ctx.drawImage(bitmap,(1200-w)/2,(1200-h)/2,w,h);bitmap.close();
return {original:URL.createObjectURL(file),white:canvas.toDataURL('image/png'),fileName:file.name,file};
}
export async function combinePhotos(a:PhotoEvidence,b:PhotoEvidence):Promise<string>{const images=await Promise.all([a.white,b.white].map(src=>new Promise<HTMLImageElement>((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(new Error('Could not decode photograph'));image.src=src;})));const canvas=document.createElement('canvas');canvas.width=2400;canvas.height=1200;const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Canvas unavailable');images.forEach((image,i)=>ctx.drawImage(image,i*1200,0));return canvas.toDataURL('image/png');}
