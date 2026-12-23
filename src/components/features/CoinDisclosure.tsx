import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
interface CoinDisclosureProps {title:string;hint?:string;icon?:ReactNode;children:ReactNode;defaultOpen?:boolean}
export default function CoinDisclosure({title,hint,icon,children,defaultOpen=false}:CoinDisclosureProps){
 return <details className="np-result-detail np-profile-section" open={defaultOpen||undefined}>
  <summary>{icon}<span>{title}{hint&&<small className="np-disclosure-hint">{hint}</small>}</span><ChevronDown size={18} className="np-chevron" aria-hidden="true"/></summary>
  <div className="np-detail-content">{children}</div>
 </details>;
}
