import type { RefObject } from 'react';
import { AlertCircle,Camera } from 'lucide-react';
import { useStudioPreview } from '@/hooks/useStudioPreview';
import type { StudioFace } from '@/hooks/useStudioCapture';
interface StudioCameraViewfinderProps {video:RefObject<HTMLVideoElement>;previewAspect:number;face:StudioFace;ready:boolean;starting:boolean;error:string;digitalZoom:number;onReady:()=>void;onRetry:()=>void}
export default function StudioCameraViewfinder(p:StudioCameraViewfinderProps){
 const preview=useStudioPreview(p.previewAspect),guide=Math.min(preview.size.width*.8,preview.size.height*.8);
 return <div ref={preview.container} className="studio-viewfinder">
  <div className="studio-video-window" style={preview.size}><video ref={p.video} autoPlay muted playsInline onLoadedData={p.onReady} onCanPlay={p.onReady} style={{transform:`scale(${p.digitalZoom})`}} aria-label="Live rear camera preview"/></div>
  {p.ready&&<><div className="studio-guide" style={{width:guide}} aria-hidden="true"/><p className="studio-viewfinder-hint">{p.face==='Reverse'?'Turn the coin over. Capture the reverse.':'Position the entire coin inside the guide.'}</p></>}
  {!p.ready&&<div className="studio-camera-message">{p.error?<AlertCircle size={32}/>:<Camera size={36}/>}<p role={p.error?'alert':'status'}>{p.error||(p.starting?'Opening your rear camera…':'Waiting for a camera frame…')}</p>{p.error&&<button className="secondary-button" disabled={p.starting} onClick={p.onRetry}>Retry camera</button>}<p className="studio-subtle">You can also use Device camera or your photo library below.</p></div>}
 </div>;
}
