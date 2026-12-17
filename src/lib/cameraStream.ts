/** Reused from SwishWeb-v2 src/lib/cameraStream.ts; no server or image algorithm. */
export function cameraVideoConstraints(facing:string,deviceId?:string):MediaTrackConstraints {
 return {...(deviceId?{deviceId:{exact:deviceId}}:{facingMode:{ideal:facing}}),width:{ideal:4096,max:4096},height:{ideal:3072,max:4096},aspectRatio:{ideal:4/3}};
}
export async function requestCameraStream(media:MediaDevices,facing:string,deviceId?:string):Promise<MediaStream>{
 try{return await media.getUserMedia({video:cameraVideoConstraints(facing,deviceId),audio:false});}
 catch(cause){const name=cause instanceof Error?cause.name:'';if(name!=='OverconstrainedError'&&!(deviceId&&name==='NotFoundError'))throw cause;return media.getUserMedia({video:{facingMode:{ideal:facing}},audio:false});}
}
export function cameraErrorMessage(cause:unknown):string{
 const name=cause instanceof Error?cause.name:'';
 if(name==='NotAllowedError'||name==='SecurityError')return 'Allow camera access in browser settings, or use Device camera / Upload. Embedded previews may block camera access.';
 if(name==='NotReadableError'||name==='AbortError')return 'Camera busy. Close other camera apps and retry, or use Device camera / Upload.';
 if(name==='NotFoundError')return 'No browser camera found. Use Device camera / Upload.';
 return cause instanceof Error?cause.message:'Camera unavailable. Use Device camera / Upload.';
}
export function releaseCameraStream(stream:MediaStream|null){stream?.getTracks().forEach(track=>{track.onended=null;track.stop();});}
