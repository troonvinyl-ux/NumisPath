import { Link } from 'react-router-dom';
import { useState, type ReactNode } from 'react';
import { ArrowLeft, Camera, CheckCircle2, ChevronDown, Scale, Plus, RefreshCw, Maximize2, X } from 'lucide-react';
import { resultTitle, marketSummary, friendlyCoinError, type ResultRecord } from '@/lib/coinResultPresentation';
import CoinProfile from '@/components/features/CoinProfile';
import './coin-result.css';

type Props={
 photos:{label:string;src?:string;prepared?:string;engine?:string}[]; candidates:ResultRecord[]; selected:number; onSelect:(i:number)=>void;
 studioBusy?:boolean; studioMessage?:string; onPrepare?:()=>void;
 raw?:ResultRecord; valuation?:ResultRecord; valuing?:boolean; valuationError?:string; onValue?:()=>void;
 weight?:string; diameter?:string; onBack:()=>void; onRetake?:(face:'Obverse'|'Reverse')=>void; onSave:()=>void; saving?:boolean; locked?:boolean;
 error?:string; saved?:boolean; onAnother?:()=>void; collectionHref:string; saveLabel?:string; children?:ReactNode;
};
function Detail({title,icon,children}:{title:string;icon:ReactNode;children:ReactNode}){return <details className="np-result-detail"><summary>{icon}<span>{title}</span><ChevronDown size={16} className="np-chevron"/></summary><div className="np-detail-content">{children}</div></details>}
export default function CoinResult({photos,candidates,selected,onSelect,raw,valuation,valuing,valuationError,onValue,weight,diameter,onBack,onRetake,onSave,saving,locked,error,saved,onAnother,collectionHref,saveLabel,children,studioBusy,studioMessage,onPrepare}:Props){
 const c=candidates[selected]||{}, market=marketSummary(valuation);
 const [expanded,setExpanded]=useState<string>();
 const [originalFaces,setOriginalFaces]=useState<string[]>([]);
 const [failedPreviews,setFailedPreviews]=useState<string[]>([]);
 const [retakeOptions,setRetakeOptions]=useState(false);
 const hasCandidate=!!candidates[selected];
 const photoOptions=photos.some(p=>p.prepared&&p.src);
 return <section className="np-result" aria-label="Coin identification result">
  <header className="np-result-header"><button type="button" onClick={onBack} disabled={saving||locked} aria-label="Return to photographs"><ArrowLeft size={21}/></button><div><h1>{saved?'Added to collection':'Review your coin'}</h1></div>{saved?<CheckCircle2 className="np-success" size={24}/>:null}</header>
  <CoinProfile candidate={c} raw={raw} valuation={valuation} weight={weight} diameter={diameter} marketAction={onValue&&!saved&&<button type="button" className="np-text-action" onClick={onValue} disabled={valuing||saving||locked}><RefreshCw size={15} className={valuing?'animate-spin':''}/>{valuing?'Estimating':market.display?'Refresh':'Get estimate'}</button>} marketMessage={valuationError&&!market.display?<p>{friendlyCoinError(valuationError,'value')}</p>:undefined} photos={<>
  <div className="np-photo-pair" data-photo-engine="shared-swish">{photos.map(p=>{const original=originalFaces.includes(p.label)||!!p.prepared&&failedPreviews.includes(p.prepared),src=!original&&p.prepared?p.prepared:p.src;return <figure key={p.label}><button type="button" className="np-photo" disabled={!src} onClick={()=>setExpanded(src)} aria-label={'Enlarge '+p.label}>{src?<><img src={src} alt={p.label+' photograph'} onError={()=>{if(p.prepared&&src===p.prepared)setFailedPreviews(urls=>urls.includes(src)?urls:[...urls,src]);}}/><Maximize2 size={15} className="np-photo-expand"/></>:<Camera size={28}/>}</button><figcaption>{p.label}{src&&src===p.src?' · Original':src&&p.engine?' · '+p.engine:''}</figcaption></figure>;})}</div>
  {studioBusy&&<p className="np-muted np-photo-progress" role="status">Preparing photographs…</p>}
  {!studioBusy&&onPrepare&&!saved&&<div className="np-photo-progress"><p className="np-muted" role="status">{studioMessage||'A photograph could not be isolated. Your original is retained.'}</p><button type="button" className="np-text-action min-h-11" disabled={saving||locked} onClick={onPrepare}><RefreshCw size={15}/>Retry background removal</button></div>}
  {expanded&&<div className="np-image-overlay" role="dialog" aria-modal="true" aria-label="Coin photograph" onClick={()=>setExpanded(undefined)} onKeyDown={e=>{if(e.key==='Escape')setExpanded(undefined)}}><button type="button" autoFocus onClick={()=>setExpanded(undefined)} aria-label="Close photograph"><X size={24}/></button><img src={expanded} alt="Enlarged coin photograph" onClick={e=>e.stopPropagation()}/></div>}
  </>} >{children}</CoinProfile>
  {candidates.length>1&&!saved&&<Detail title="Other possible identifications" icon={<Scale size={18}/>}><fieldset disabled={saving||locked}>{candidates.map((item,i)=><label className="np-option" key={i}><input type="radio" name="np-candidate" checked={selected===i} onChange={()=>onSelect(i)}/><span>{resultTitle(item)}</span></label>)}</fieldset></Detail>}
  {photoOptions&&!studioBusy&&<Detail title="Photograph options" icon={<Camera size={18}/>} >{photos.filter(p=>p.prepared&&p.src).map(p=><button key={p.label} type="button" className="np-text-action min-h-11" onClick={()=>setOriginalFaces(faces=>faces.includes(p.label)?faces.filter(face=>face!==p.label):[...faces,p.label])}>{p.label}: {originalFaces.includes(p.label)?'View prepared photo':'View original'}</button>)}</Detail>}
  {error&&<p className="np-caution" role="alert">{friendlyCoinError(error,hasCandidate?'save':'identify',!!locked)}</p>}
  <div className="np-action-spacer"/>
  <footer className="np-result-actions">{saved?<><button type="button" className="np-primary" onClick={onAnother}>Identify another coin</button><Link className="np-secondary" to={collectionHref}>View saved coin</Link></>:<><button type="button" className="np-primary" disabled={!hasCandidate||saving} onClick={onSave}><Plus size={19}/>{saving?'Saving…':saveLabel||'Add to collection'}</button>{retakeOptions&&onRetake&&<div className="grid grid-cols-2 gap-2"><button type="button" className="np-secondary" disabled={saving||locked} onClick={()=>{setRetakeOptions(false);onRetake('Obverse');}}>Retake obverse</button><button type="button" className="np-secondary" disabled={saving||locked} onClick={()=>{setRetakeOptions(false);onRetake('Reverse');}}>Retake reverse</button></div>}<button type="button" className="np-secondary" onClick={onRetake?()=>setRetakeOptions(v=>!v):onBack} disabled={saving||locked} aria-expanded={onRetake?retakeOptions:undefined}>{retakeOptions&&onRetake?'Cancel':'Retake photographs'}</button></>}</footer>
 </section>
}
