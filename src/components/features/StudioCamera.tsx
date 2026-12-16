import {createPortal} from 'react-dom';
import {useStudioCamera} from '@/hooks/useStudioCamera';
import {useStudioCapture,type StudioFace} from '@/hooks/useStudioCapture';
import {useStudioDialog} from '@/hooks/useStudioDialog';
import StudioCameraHeader from '@/components/features/StudioCameraHeader';
import StudioCameraControls from '@/components/features/StudioCameraControls';
import StudioCameraViewfinder from '@/components/features/StudioCameraViewfinder';
import type {PhotoEvidence} from '@/lib/photography';
import './studio-camera.css';
interface StudioCameraProps {initialFace?:StudioFace;obverse?:PhotoEvidence;onCapture:(face:StudioFace,photo:PhotoEvidence)=>void;onClose:()=>void}
export default function StudioCamera({initialFace='Obverse',obverse,onCapture,onClose}:StudioCameraProps){
 const c=useStudioCamera();
 const close=()=>{c.stop();onClose();};
 const s=useStudioCapture({initialFace,obverse,onCapture,onClose:close,capture:c.capture});
 const dialog=useStudioDialog(close,s.busy);
 return createPortal(<div ref={dialog} role="dialog" aria-modal="true" aria-labelledby="studio-camera-title" tabIndex={-1} className="studio-camera">
  <StudioCameraHeader face={s.face} busy={s.busy} onClose={close}/>
  <StudioCameraViewfinder video={c.video} previewAspect={c.previewAspect} face={s.face} ready={c.ready} starting={c.starting} error={c.error} digitalZoom={c.digitalZoom} onReady={c.setReady} onRetry={()=>void c.start()}/>
  <StudioCameraControls face={s.face} obverse={s.obverse} busy={s.busy} ready={c.ready} starting={c.starting} torchAvailable={c.caps.torch===true} torch={c.torch} adjusting={false} zoom={c.zoom} zoomRange={c.zoomRange} digital={!c.caps.zoom} error={s.error} onTorch={()=>void c.toggleTorch()} onZoom={v=>void c.changeZoom(v)} onCapture={()=>void s.shoot()} onLoad={f=>void s.load(f)} onRetake={()=>s.setFace('Obverse')}/>
 </div>,document.body);
}
