import { useState, type ReactNode } from 'react';
import { ArrowLeft, Camera, CheckCircle2, ChevronDown, BookOpen, ChartNoAxesCombined, Scale, ShieldCheck, Plus, RefreshCw, Maximize2, X } from 'lucide-react';
import { asResultRecord, resultText, resultTitle, resultWarnings, resultLines, marketSummary, catalogueLink, type ResultRecord } from '@/lib/coinResultPresentation';
import './coin-result.css';
import { PHOTO_PIPELINE_VERSION } from '@/lib/localCoinPhoto';

type Props={
 photos:{label:string;src?:string;prepared?:string}[]; candidates:ResultRecord[]; selected:number; onSelect:(i:number)=>void;
 studioBusy?:boolean; studioMessage?:string; onPrepare?:()=>void;
 raw?:ResultRecord; valuation?:ResultRecord; valuing?:boolean; valuationError?:string; onValue?:()=>void;
 weight?:string; diameter?:string; onBack:()=>void; onSave:()=>void; saving?:boolean; locked?:boolean;
 error?:string; saved?:boolean; onAnother?:()=>void; collectionHref:string; saveLabel?:string; children?:ReactNode;
};
function Detail({title,icon,children}:{title:string;icon:ReactNode;children:ReactNode}){return <details className="np-result-detail"><summary>{icon}<span>{title}</span><ChevronDown size={16} className="np-chevron"/></summary><div className="np-detail-content">{children}</div></details>}
export default function CoinResult({photos,candidates,selected,onSelect,raw,valuation,valuing,valuationError,onValue,weight,diameter,onBack,onSave,saving,locked,error,saved,onAnother,collectionHref,saveLabel,children,studioBusy,studioMessage,onPrepare}:Props){
 const c=candidates[selected]||{}, title=resultTitle(c), facts=asResultRecord(c.attributes), market=marketSummary(valuation), warnings=resultWarnings(c,raw);
 const confidence=typeof c.confidence==='number'&&c.confidence>=0&&c.confidence<=1?c.confidence:undefined;
 const reference=resultText(c.reference,c.catalogueNumber,c.catalogue_number,c.numistaN,facts.reference), url=catalogueLink(c);
 const condition=resultText(c.condition_assumed,c.condition,c.grade,facts.condition);
 const [expanded,setExpanded]=useState<string>();
 const [originalFaces,setOriginalFaces]=useState<string[]>([]);
 const hasCandidate=!!candidates[selected];
 const provisional=!hasCandidate||confidence===undefined||confidence<0.85||warnings.length>0||!!c._numista_reference_source;
 return <section className="np-result" aria-label="Coin identification result">
  <header className="np-result-header"><button type="button" onClick={onBack} disabled={saving||locked} aria-label="Return to photographs"><ArrowLeft size={21}/></button><div><h1>{saved?'Added to collection':'Review your coin'}</h1><p>NUMISPATH · SWISH ID Studio</p></div>{saved?<CheckCircle2 className="np-success" size={24}/>:<Camera size={21} className="np-gold"/>}</header>
  <div className="np-photo-pair">{photos.map(p=>{const original=originalFaces.includes(p.label),src=!original&&p.prepared?p.prepared:p.src;return <figure key={p.label}><button type="button" className="np-photo" disabled={!src} onClick={()=>setExpanded(src)} aria-label={'Enlarge '+p.label}>{src?<><img src={src} alt={p.label+(src===p.prepared?' local transparent cutout':' original photograph')} onError={()=>{if(src===p.prepared)setOriginalFaces(faces=>faces.includes(p.label)?faces:[...faces,p.label]);}}/><Maximize2 size={15} className="np-photo-expand"/></>:<Camera size={28}/>}</button><figcaption>{p.label}{p.prepared&&p.src&&<button type="button" className="np-text-action mx-auto min-h-11 rounded px-2 hover:opacity-80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2" onClick={()=>setOriginalFaces(faces=>original?faces.filter(face=>face!==p.label):[...faces,p.label])}>{original?'View cutout':'View original'}</button>}</figcaption></figure>;})}</div>
  {(studioBusy||studioMessage||onPrepare)&&<div className="np-eyebrow-row mt-2"><p role="status">{studioBusy?'Preparing private local cutouts…':studioMessage}</p>{onPrepare&&<button type="button" className="np-text-action min-h-11 rounded px-2 hover:opacity-80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2" disabled={studioBusy||saving||locked} onClick={onPrepare}><RefreshCw size={15}/>Retry local cutouts</button>}</div>}
  <p className="np-muted" style={{fontSize:10,marginTop:4}}>Photo engine: {PHOTO_PIPELINE_VERSION} · {photos.filter(p=>p.prepared&&!originalFaces.includes(p.label)).length}/{photos.length} cutouts displayed</p>
  {expanded&&<div className="np-image-overlay" role="dialog" aria-modal="true" aria-label="Coin photograph" onClick={()=>setExpanded(undefined)} onKeyDown={e=>{if(e.key==='Escape')setExpanded(undefined)}}><button type="button" autoFocus onClick={()=>setExpanded(undefined)} aria-label="Close photograph"><X size={24}/></button><img src={expanded} alt="Enlarged coin photograph" onClick={e=>e.stopPropagation()}/></div>}
  <div className="np-attribution">
   <div className="np-eyebrow-row"><span className={saved?'np-status np-success':'np-status'}>{saved?'Collection only':!hasCandidate?'Attribution not established':provisional?'Provisional attribution':'AI attribution · review'}</span>{candidates.length>1&&<span className="np-muted">{candidates.length} candidates</span>}</div>
   <h2>{title}</h2><p className="np-subtitle">{[resultText(c.country,c.country_of_origin,facts.country),resultText(c.year,c.date,facts.year),resultText(c.denomination,facts.denomination)].filter(Boolean).join(' · ')||'Catalogue details not established'}</p>
   {warnings.length>0&&<p className="np-caution"><ShieldCheck size={16}/><span>{warnings[0]}{warnings.length>1?' · More in evidence':''}</span></p>}
   {saved&&<p className="np-muted">Original photographs and attribution saved. No eBay listing created.</p>}
  </div>
  <div className="np-value" aria-live="polite"><div className="np-eyebrow-row"><span>Estimated market value</span>{onValue&&!saved&&<button type="button" className="np-text-action" onClick={onValue} disabled={valuing||saving||locked}><RefreshCw size={15} className={valuing?'animate-spin':''}/>{valuing?'Researching':'Research'}</button>}</div><div className="np-price">{valuing?'Researching…':market.display||'Not established'}</div><p>{valuing?'Checking SWISH market evidence':market.display?market.evidence:valuationError||'No supported price range available yet.'}</p>{condition&&<p className="np-muted">Reported condition: {condition}</p>}</div>
  <dl className="np-facts">{[['Metal',resultText(c.metal,c.alloy,facts.metal)||'Unknown'],['Weight',weight?weight+' g':'Not measured'],['Diameter',diameter?diameter+' mm':'Not measured']].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
  {candidates.length>1&&!saved&&<Detail title="Alternative attributions" icon={<Scale size={18}/>}><fieldset disabled={saving||locked}>{candidates.map((item,i)=><label className="np-option" key={i}><input type="radio" name="np-candidate" checked={selected===i} onChange={()=>onSelect(i)}/><span>{resultTitle(item)}{typeof item.confidence==='number'&&item.confidence>=0&&item.confidence<=1&&<small>{Math.round(item.confidence*100)}% reported confidence</small>}</span></label>)}</fieldset></Detail>}
  <Detail title="Catalogue & references" icon={<BookOpen size={18}/>}><p>{reference||'No catalogue reference established.'}</p>{url&&<a href={url} target="_blank" rel="noopener noreferrer">Open reference ↗</a>}{c._numista_reference_source&&<p>Seller-supplied reference. Compare both faces and measurements; not physical authentication.</p>}</Detail>
  <Detail title="Market research" icon={<ChartNoAxesCombined size={18}/>}><p>{market.display?market.evidence:'No supported valuation available.'}</p>{market.warnings.map((w,i)=><p key={i}>{w}</p>)}{valuationError&&market.display&&<p>{valuationError}</p>}<p>Asking prices are not completed sales. Estimates are conditional on attribution and condition.</p></Detail>
  <Detail title="Identification evidence" icon={<ShieldCheck size={18}/>}><p>{confidence===undefined?'Confidence not supplied':Math.round(confidence*100)+'% reported identification confidence'}. AI attribution is not authentication.</p>{resultText(c.description)&&<p>{resultText(c.description)}</p>}{[...resultLines(c.evidence),...warnings].map((w,i)=><p key={i}>{w}</p>)}{children}</Detail>
  {error&&<p className="np-caution" role="alert">{error}</p>}
  <div className="np-action-spacer"/>
  <footer className="np-result-actions">{saved?<><button type="button" className="np-primary" onClick={onAnother}>Identify another coin</button><a className="np-secondary" href={collectionHref}>Open collection</a></>:<><button type="button" className="np-primary" disabled={!hasCandidate||saving} onClick={onSave}><Plus size={19}/>{saving?'Saving…':saveLabel||'Add to collection'}</button><button type="button" className="np-secondary" onClick={onBack} disabled={saving||locked}>Continue photographs</button></>}</footer>
 </section>
}
