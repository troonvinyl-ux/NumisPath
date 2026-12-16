import { X } from 'lucide-react';
import type { StudioFace } from '@/hooks/useStudioCapture';
interface StudioCameraHeaderProps {face:StudioFace;busy:boolean;onClose:()=>void}
export default function StudioCameraHeader({face,busy,onClose}:StudioCameraHeaderProps){return <header className="studio-camera-header"><div><p className="eyebrow">NumisPath · NumisStudio</p><h2 id="studio-camera-title">{face} <span>· {face==='Obverse'?'1':'2'} of 2</span></h2></div><button className="studio-icon-button" aria-label="Close camera" disabled={busy} onClick={onClose}><X size={24}/></button></header>;}
