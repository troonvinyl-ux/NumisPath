import { decodePhotoUrl } from '@/lib/photography';
import { studioFrame,studioOutputSize } from '@/lib/studioCameraGeometry';
interface PhotoLimit { max?:number }
interface StillCapabilities {imageWidth?:PhotoLimit;imageHeight?:PhotoLimit}
interface StillSettings {imageWidth?:number;imageHeight?:number}
interface StillCapture {takePhoto:(settings?:StillSettings)=>Promise<Blob>;getPhotoCapabilities?:()=>Promise<StillCapabilities>}
type StillConstructor=new(track:MediaStreamTrack)=>StillCapture;
function deadline<T>(promise:Promise<T>,ms:number):Promise<T> {
 let timer:ReturnType<typeof setTimeout>;
 return Promise.race([promise,new Promise<T>((_,reject)=>{timer=setTimeout(()=>reject(new Error('Camera still timed out.')),ms);})]).finally(()=>clearTimeout(timer));
}
async function sensorPhoto(track:MediaStreamTrack):Promise<Blob|undefined> {
 const Capture=(globalThis as typeof globalThis & {ImageCapture?:StillConstructor}).ImageCapture;
 if(!Capture||track.readyState!=='live')return undefined;
 // Browser-advertised still capture is optional; fall back to the current frame on hardware errors.
 try {
  const capture=new Capture(track),caps=await deadline(capture.getPhotoCapabilities?.()??Promise.resolve({} as StillCapabilities),800).catch(()=>({} as StillCapabilities));
  const w=caps.imageWidth?.max,h=caps.imageHeight?.max,settings:StillSettings={};
  if(w&&h&&Number.isFinite(w)&&Number.isFinite(h)&&w>0&&h>0){const scale=Math.min(1,Math.sqrt(12_000_000/(w*h)));settings.imageWidth=Math.floor(w*scale);settings.imageHeight=Math.floor(h*scale);}
  const blob=await deadline(capture.takePhoto(settings),3500);
  return blob.size>0&&(!blob.type||blob.type.startsWith('image/'))?blob:undefined;
 }catch{return undefined;}
}
export async function captureStudioPhoto(video:HTMLVideoElement,track:MediaStreamTrack,zoom:number,signal:AbortSignal):Promise<File> {
 const previewWidth=video.videoWidth,previewHeight=video.videoHeight;
 if(track.readyState!=='live'||!previewWidth||!previewHeight)throw new Error('Wait for a usable camera frame.');
 const still=await sensorPhoto(track);signal.throwIfAborted();
 let source:CanvasImageSource=video,width=previewWidth,height=previewHeight,owned:string|undefined;
 if(still){owned=URL.createObjectURL(still);const image=await decodePhotoUrl(owned).catch(()=>undefined);if(image){source=image;width=image.naturalWidth;height=image.naturalHeight;}}
 const canvas=document.createElement('canvas');
 try {
  signal.throwIfAborted();if(track.readyState!=='live')throw new Error('Camera stopped. Retry your capture.');
  const frame=studioFrame(width,height,previewWidth,previewHeight,zoom),size=studioOutputSize(frame);
  canvas.width=size.width;canvas.height=size.height;const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Camera canvas unavailable.');
  ctx.drawImage(source,frame.x,frame.y,frame.width,frame.height,0,0,size.width,size.height);
  const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('Capture failed. Use Device camera.')),'image/png'));
  signal.throwIfAborted();return new File([blob],'numispath-'+Date.now()+'.png',{type:'image/png'});
 }finally{if(owned)URL.revokeObjectURL(owned);canvas.width=1;canvas.height=1;}
}
