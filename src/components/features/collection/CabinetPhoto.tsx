import { useEffect,useState } from 'react';
import { ImageOff } from 'lucide-react';
interface CabinetPhotoProps {src:string;original:string;alt:string;paired:boolean}
export default function CabinetPhoto({src,original,alt,paired}:CabinetPhotoProps){
 const [failed,setFailed]=useState(false),[originalFailed,setOriginalFailed]=useState(false);
 useEffect(()=>{setFailed(false);setOriginalFailed(false);},[src,original]);
 if(originalFailed)return <span className="flex h-full flex-1 items-center justify-center text-muted-foreground" role="img" aria-label={alt+' unavailable'}><ImageOff size={20}/></span>;
 return <img src={failed?original:src} alt={alt} loading="lazy" decoding="async" onError={()=>{if(src===original||failed)setOriginalFailed(true);else setFailed(true);}} className={`h-full min-w-0 object-contain ${paired?'w-1/2':'w-full'}`}/>;
}
