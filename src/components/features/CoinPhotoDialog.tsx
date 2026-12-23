import { useEffect,useRef } from 'react';
import { X } from 'lucide-react';
interface CoinPhotoDialogProps {src:string;onClose:()=>void}
export default function CoinPhotoDialog({src,onClose}:CoinPhotoDialogProps){
 const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const node=dialog.current;if(node&&!node.open)node.showModal();return()=>{node?.close();};},[]);
 return <dialog ref={dialog} className="np-photo-dialog" aria-label="Enlarged coin photograph" onCancel={event=>{event.preventDefault();onClose();}} onClick={event=>{if(event.target===event.currentTarget)onClose();}}>
  <button type="button" autoFocus onClick={onClose} aria-label="Close photograph"><X size={24}/></button>
  <img src={src} alt="Enlarged coin photograph"/>
 </dialog>;
}
