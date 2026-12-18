import { Link } from 'react-router-dom';
import { useState, type ReactNode } from 'react';
import { ArrowLeft, Camera, CheckCircle2, ChevronDown, BookOpen, Scale, Plus, RefreshCw, Maximize2, X } from 'lucide-react';
import { asResultRecord, resultText, resultTitle, resultWarnings, marketSummary, catalogueLink, friendlyCoinError, type ResultRecord } from '@/lib/coinResultPresentation';
import { PHOTO_PIPELINE_VERSION } from '@/lib/localCoinPhoto';
import './coin-result.css';

type Props={
 photos:{label:string;src?:string;prepared?:string}[]; candidates:ResultRecord[]; selected:number; onSelect:(i:number)=>void;
 studioBusy?:boolean; studioMessage?:string; onPrepare?:()=>void;
 raw?:ResultRecord; valuation?:ResultRecord; valuing?:boolean; valuationError?:string; onValue?:()=>void;
 weight?:string; diameter?:string; onBack:()=>void; onRetake?:(face:'Obverse'|'Reverse')=>void; onSave:()=>void; saving?:boolean; locked?:boolean;
 error?:string; saved?:boolean; onAnother?:()=>void; collectionHref:string; saveLabel?:string; children?:ReactNode;
};
function Detail({title,icon,children}:{title:string;icon:ReactNode;children:ReactNode}){return <details className="np-result-detail"><summary>{icon}<span>{title}</span><ChevronDown size={16} className="np-chevron"/></summary><div className="np-detail-content">{children}</div></details>}
export default function CoinResult({photos,candidates,selected,onSelect,raw,valuation,valuing,valuationError,onValue,weight,diameter,onBack,onRetake,onSave,saving,locked,error,saved,onAnother,collectionHref,saveLabel,children,studioBusy,onPrepare}:Props){
 const c=candidates[selected]||{}, title=resultTitle(c), facts=asResultRecord(c.attributes), market=marketSummary(valuation), warnings=resultWarnings(c,raw);
 const confidence=typeof c.confidence==='number'&&c.confidence>=0&&c.confidence<=1?c.confidence:undefined;
 const reference=resultText(c.reference,c.catalogueNumber,c.catalogue_number,c.numistaN,facts.reference), url=catalogueLink(c);
 const condition=resultText(c.condition_assumed,c.condition,c.grade,facts.condition);
 const [expanded,setExpanded]=useState<string>();
 const [originalFaces,setOriginalFaces]=useState<string[]>([]);
 const [failedPreviews,setFailedPreviews]=useState<string[]>([]);
 const [retakeOptions,setRetakeOptions]=useState(false);
 const hasCandidate=!!candidates[selected];
 const provisional=!hasCandidate||confidence===undefined||confidence<0.85||warnings.length>0||!!c._numista_reference_source;
 const fields=[
  ['Country',resultText(c.country,c.country_of_origin,facts.country)],
  ['Date',resultText(c.year,c.date,facts.year)],
  ['Denomination',resultText(c.denomination,facts.denomination)],
  ['Metal',resultText(c.metal,c.alloy,facts.metal)],
  ['Weight',weight?weight+' g':resultText(c.weight,facts.weight)],
  ['Diameter',diameter?diameter+' mm':resultText(c.diameter,facts.diameter)],
  ['Mint',resultText(c.mint,facts.mint)],
  ['Condition',condition],
 ].filter(([,value])=>value);
 const description=resultText(c.description,facts.description),obverse=resultText(c.obverse,facts.obverse),reverse=resultText(c.reverse,facts.reverse);
 const photoOptions=photos.some(p=>p.prepared&&p.src);
 return <section className="np-result" aria-label="Coin identification result">
  <header className="np-result-header"><button type="button" onClick={onBack} disabled={saving||locked} aria-label="Return to photographs"><ArrowLeft size={21}/></button><div><h1>{saved?'Added to collection':'Review your coin'}</h1></div>{saved?<CheckCircle2 className="np-success" size={24}/>:null}</header>
  <div className="np-attribution">
   <h2>{title}</h2>
   {hasCandidate&&provisional&&<span className="np-status">Provisional identification</span>}
   {!hasCandidate&&<p className="np-muted">Try another photograph to identify this coin.</p>}
  </div>
  <div className="np-photo-pair" data-photo-engine={PHOTO_PIPELINE_VERSION}>{photos.map(p=>{const original=originalFaces.includes(p.label)||!!p.prepared&&failedPreviews.includes(p.prepared),src=!original&&p.prepared?p.prepared:p.src;return <figure key={p.label}><button type="button" className="np-photo" disabled={!src} onClick={()=>setExpanded(src)} aria-label={'Enlarge '+p.label}>{src?<><img src={src} alt={p.label+' photograph'} onError={()=>{if(p.prepared&&src===p.prepared)setFailedPreviews(urls=>urls.includes(src)?urls:[...urls,src]);}}/><Maximize2 size={15} className="np-photo-expand"/></>:<Camera size={28}/>}</button><figcaption>{p.label}{src&&src===p.src?' · Original':''}</figcaption></figure>;})}</div>
  {studioBusy&&<p className="np-muted np-photo-progress" role="status">Preparing photographs…</p>}
  {!studioBusy&&onPrepare&&!saved&&<div className="np-photo-progress"><p className="np-muted" role="status">A photograph could not be isolated. Your original is retained.</p><button type="button" className="np-text-action min-h-11" disabled={saving||locked} onClick={onPrepare}><RefreshCw size={15}/>Retry background removal</button></div>}
  {expanded&&<div className="np-image-overlay" role="dialog" aria-modal="true" aria-label="Coin photograph" onClick={()=>setExpanded(undefined)} onKeyDown={e=>{if(e.key==='Escape')setExpanded(undefined)}}><button type="button" autoFocus onClick={()=>setExpanded(undefined)} aria-label="Close photograph"><X size={24}/></button><img src={expanded} alt="Enlarged coin photograph" onClick={e=>e.stopPropagation()}/></div>}
  <div className="np-value" aria-live="polite"><div className="np-eyebrow-row"><span>Estimated value</span>{onValue&&!saved&&<button type="button" className="np-text-action" onClick={onValue} disabled={valuing||saving||locked}><RefreshCw size={15} className={valuing?'animate-spin':''}/>{valuing?'Estimating':market.display?'Refresh':'Get estimate'}</button>}</div><div className="np-price">{valuing?'Estimating…':market.display||'Not available'}</div>{!valuing&&market.display&&<p>{market.verified?'Based on reported sales':market.source==='browse_ai_blend'?'Asking-price estimate, not confirmed sales':'Indicative estimate, not confirmed sales'}</p>}{!valuing&&!market.display&&valuationError&&<p>{friendlyCoinError(valuationError,'value')}</p>}</div>
  {fields.length>0&&<dl className="np-facts">{fields.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
  {candidates.length>1&&!saved&&<Detail title="Other possible identifications" icon={<Scale size={18}/>}><fieldset disabled={saving||locked}>{candidates.map((item,i)=><label className="np-option" key={i}><input type="radio" name="np-candidate" checked={selected===i} onChange={()=>onSelect(i)}/><span>{resultTitle(item)}</span></label>)}</fieldset></Detail>}
  {(reference||url||description||obverse||reverse||children)&&<Detail title="Coin details & references" icon={<BookOpen size={18}/>} >{description&&<p>{description}</p>}{obverse&&<p><strong>Obverse:</strong> {obverse}</p>}{reverse&&<p><strong>Reverse:</strong> {reverse}</p>}{reference&&<p><strong>Reference:</strong> {reference}</p>}{url&&<a href={url} target="_blank" rel="noopener noreferrer">View catalogue reference</a>}{c._numista_reference_source&&<p>Compare the supplied reference with both faces of the coin.</p>}{children}</Detail>}
  {photoOptions&&!studioBusy&&<Detail title="Photograph options" icon={<Camera size={18}/>} >{photos.filter(p=>p.prepared&&p.src).map(p=><button key={p.label} type="button" className="np-text-action min-h-11" onClick={()=>setOriginalFaces(faces=>faces.includes(p.label)?faces.filter(face=>face!==p.label):[...faces,p.label])}>{p.label}: {originalFaces.includes(p.label)?'View prepared photo':'View original'}</button>)}</Detail>}
  {error&&<p className="np-caution" role="alert">{friendlyCoinError(error,hasCandidate?'save':'identify',!!locked)}</p>}
  <div className="np-action-spacer"/>
  <footer className="np-result-actions">{saved?<><button type="button" className="np-primary" onClick={onAnother}>Identify another coin</button><Link className="np-secondary" to={collectionHref}>My collection</Link></>:<><button type="button" className="np-primary" disabled={!hasCandidate||saving} onClick={onSave}><Plus size={19}/>{saving?'Saving…':saveLabel||'Add to collection'}</button>{retakeOptions&&onRetake&&<div className="grid grid-cols-2 gap-2"><button type="button" className="np-secondary" disabled={saving||locked} onClick={()=>{setRetakeOptions(false);onRetake('Obverse');}}>Retake obverse</button><button type="button" className="np-secondary" disabled={saving||locked} onClick={()=>{setRetakeOptions(false);onRetake('Reverse');}}>Retake reverse</button></div>}<button type="button" className="np-secondary" onClick={onRetake?()=>setRetakeOptions(v=>!v):onBack} disabled={saving||locked} aria-expanded={onRetake?retakeOptions:undefined}>{retakeOptions&&onRetake?'Cancel':'Retake photographs'}</button></>}</footer>
 </section>
}
