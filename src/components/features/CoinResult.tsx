import { useState, type ReactNode } from 'react';
import { ArrowLeft, Camera, CheckCircle2, ChevronDown, BookOpen, ChartNoAxesCombined, Scale, ShieldCheck, Plus, RefreshCw, Maximize2, X } from 'lucide-react';
import { asResultRecord, resultText, resultTitle, resultWarnings, resultLines, marketSummary, catalogueLink, type ResultRecord } from '@/lib/coinResultPresentation';
import './coin-result.css';

type Props={
 photos:{label:string;src?:string;prepared?:string}[]; studioBusy?:boolean;studioMessage?:string;onPrepare?:()=>void; candidates:ResultRecord[]; selected:number; onSelect:(i:number)=>void;
 raw?:ResultRecord; valuation?:ResultRecord; valuing?:boolean; valuationError?:string; onValue?:()=>void;
 weight?:string; diameter?:string; onBack:()=>void; onSave:()=>void; saving?:boolean; locked?:boolean;
 error?:string; saved?:boolean; onAnother?:()=>void; collectionHref:string; saveLabel?:string; children?:ReactNode;
};
function Detail({title,icon,children}:{title:string;icon:ReactNode;children:ReactNode}){return <details className="np-result-detail"><summary>{icon}<span>{title}</span><ChevronDown size={16} className="np-chevron"/></summary><div className="np-detail-content">{children}</div></details>}
export default function CoinResult({photos,studioBusy,studioMessage,onPrepare,candidates,selected,onSelect,raw,valuation,valuing,valuationError,onValue,weight,diameter,onBack,onSave,saving,locked,error,saved,onAnother,collectionHref,saveLabel,children}:Props){
 const c=candidates[selected]||{}, title=resultTitle(c), facts=asResultRecord(c.attributes), market=marketSummary(valuation), warnings=resultWarnings(c,raw);
 const confidence=typeof c.confidence==='number'&&c.confidence>=0&&c.confidence<=1?c.confidence:undefined;
 const reference=resultText(c.reference,c.catalogueNumber,c.catalogue_number,c.numistaN,facts.reference), url=catalogueLink(c);
 const condition=resultText(c.condition_assumed,c.condition,c.grade,facts.condition);
 const [expanded,setExpanded]=useState<string>();
 const [originalView,setOriginalView]=useState(false),[failed,setFailed]=useState<string[]>([]);
 const hasPrepared=photos.some(p=>p.prepared&&!failed.includes(p.prepared));
 const sourceFor=(p:Props['photos'][number])=>!originalView&&p.prepared&&!failed.includes(p.prepared)?p.prepared:p.src;
 const hasCandidate=!!candidates[selected];
 const provisional=!hasCandidate||confidence===undefined||confidence<0.85||warnings.length>0||!!c._numista_reference_source;
 return <section className="np-result" aria-label="Coin identification result">
  <header className="np-result-header"><button type="button" onClick={onBack} disabled={saving||locked||saved} aria-label="Return to photographs"><ArrowLeft size={21}/></button><div><h1>{saved?'Added to collection':'Review your coin'}</h1><p>NUMISPATH · SWISH ID Studio</p></div>{saved?<CheckCircle2 className="np-success" size={24}/>:<Camera size={21} className="np-gold"/>}</header>
  <div className="np-photo-pair">{photos.map(p=>{const src=sourceFor(p);return <figure key={p.label}><button type="button" className="np-photo" disabled={!src} onClick={()=>setExpanded(src)} aria-label={'Enlarge '+p.label}>{src?<><img src={src} alt={p.label+(src===p.prepared?' prepared photograph':' original photograph')} onError={()=>{if(src===p.prepared)setFailed(prev=>[...prev,src]);}}/><Maximize2 size={15} className="np-photo-expand"/></>:<Camera size={28}/>}</button><figcaption>{p.label}</figcaption></figure>})}</div>
  {(hasPrepared||studioBusy||studioMessage||onPrepare)&&<div className="np-studio-controls">
    {hasPrepared&&<div role="group" aria-label="Photograph display"><button type="button" aria-pressed={!originalView} onClick={()=>setOriginalView(false)}>Prepared</button><button type="button" aria-pressed={originalView} onClick={()=>setOriginalView(true)}>Originals</button></div>}
    <p role="status">{studioBusy?'Preparing on your device…':studioMessage||'Local cutout · check both faces against the originals.'}</p>
    {hasPrepared&&<div>{photos.filter(p=>p.prepared&&!failed.includes(p.prepared)).map(p=><a key={p.label} href={p.prepared} download={'numispath-'+p.label.toLowerCase()+'.png'}>Download {p.label} PNG</a>)}</div>}
    {onPrepare&&<button type="button" className="np-text-action" disabled={studioBusy||saving} onClick={onPrepare}><RefreshCw size={14}/>Retry local preparation</button>}
  </div>}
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
