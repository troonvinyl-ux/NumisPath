import { useState } from 'react';
import { Camera,Maximize2 } from 'lucide-react';
import CoinPhotoDialog from '@/components/features/CoinPhotoDialog';
export interface CoinResultPhoto {label:string;src?:string;prepared?:string;engine?:string}
interface CoinResultPhotosProps {photos:CoinResultPhoto[];originalFaces:string[];busy?:boolean}
export default function CoinResultPhotos({photos,originalFaces,busy=false}:CoinResultPhotosProps){
 const [expanded,setExpanded]=useState<string>(),[failedPreviews,setFailedPreviews]=useState<string[]>([]);
 return <>
  <div className="np-photo-pair" data-photo-engine="shared-swish">{photos.map(photo=>{
   const original=originalFaces.includes(photo.label)||!!photo.prepared&&failedPreviews.includes(photo.prepared);
   const src=!original&&photo.prepared?photo.prepared:photo.src;
   return <figure key={photo.label}><button type="button" className="np-photo" disabled={!src} onClick={()=>setExpanded(src)} aria-label={'Enlarge '+photo.label}>
    {src?<><img src={src} alt={photo.label+' photograph'} onError={()=>{if(src===photo.prepared)setFailedPreviews(urls=>urls.includes(src)?urls:[...urls,src]);}}/><Maximize2 size={18} className="np-photo-expand" aria-hidden="true"/></>:<Camera size={28} aria-hidden="true"/>}
   </button><figcaption>{photo.label}</figcaption></figure>;
  })}</div>
  {busy&&<p className="np-muted np-photo-progress" role="status">Preparing photographs…</p>}
  {expanded&&<CoinPhotoDialog src={expanded} onClose={()=>setExpanded(undefined)}/>}
 </>;
}
