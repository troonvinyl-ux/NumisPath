import {useAccount} from '@/contexts/AccountContext';
import {sellerAllowed} from '@/lib/sharedSeller';
import {sellCoinHref} from '@/lib/sellerNavigation';
import { Link } from 'react-router-dom';
import { useState,type ReactNode } from 'react';
import { AlertCircle,ArrowLeft,Camera,CheckCircle2,Scale,Plus,RefreshCw } from 'lucide-react';
import { resultTitle,friendlyCoinError,type ResultRecord } from '@/lib/coinResultPresentation';
import type { CoinMeasurementInput } from '@/lib/coinMeasurements';
import CoinProfile from '@/components/features/CoinProfile';
import CoinDisclosure from '@/components/features/CoinDisclosure';
import CoinResultPhotos,{type CoinResultPhoto} from '@/components/features/CoinResultPhotos';
import CoinMeasurements from '@/components/forms/CoinMeasurements';
import '@/components/features/coin-result.css';
interface CoinResultProps {
 photos:CoinResultPhoto[];candidates:ResultRecord[];selected:number;onSelect:(index:number)=>void;
 studioBusy?:boolean;studioMessage?:string;onPrepare?:()=>void;
 raw?:ResultRecord;valuation?:ResultRecord;valuing?:boolean;valuationError?:string;onValue?:()=>void;
 weight?:string;diameter?:string;onRefine?:(values:CoinMeasurementInput)=>Promise<void>;refining?:boolean;
 onBack:()=>void;onPrecision?:()=>void;onRetake?:(face:'Obverse'|'Reverse')=>void;onSave:()=>void;saving?:boolean;locked?:boolean;
 error?:string;saved?:boolean;sellingReady?:boolean;onAnother?:()=>void;collectionHref:string;saveLabel?:string;children?:ReactNode;
}
export default function CoinResult({photos,candidates,selected,onSelect,raw,valuation,valuing,valuationError,onValue,weight,diameter,onRefine,refining=false,onBack,onRetake,onPrecision,onSave,saving,locked,error,saved,sellingReady,onAnother,collectionHref,saveLabel,children,studioBusy,studioMessage,onPrepare}:CoinResultProps){
 const account=useAccount();
 const candidate=candidates[selected]||{},hasCandidate=!!candidates[selected];
 const [originalFaces,setOriginalFaces]=useState<string[]>([]),[retakeOptions,setRetakeOptions]=useState(false);
 const disabled=!!saving||!!locked||refining,photoOptions=photos.some(photo=>photo.prepared||photo.engine)||!!onPrepare||!!studioMessage;
 return <section className="np-result" aria-label="Coin identification result">
  <header className="np-result-header"><button type="button" onClick={onBack} disabled={disabled} aria-label="Return to photographs"><ArrowLeft size={21}/></button><div><h1>{saved?'Added to collection':'Review your coin'}</h1></div>{saved&&<CheckCircle2 className="np-success" size={24} aria-hidden="true"/>}</header>
  <CoinProfile candidate={candidate} raw={raw} valuation={valuation} weight={weight} diameter={diameter}
   marketAction={onValue&&!saved&&<button type="button" className="np-text-action" onClick={onValue} disabled={valuing||disabled}><RefreshCw size={16} aria-hidden="true"/>{valuing?'Estimating…':valuation?'Refresh estimate':'Get estimate'}</button>}
   marketMessage={valuationError?<p>{friendlyCoinError(valuationError,'value')}</p>:undefined}
   refinement={onRefine&&!saved&&<CoinMeasurements weight={weight} diameter={diameter} onRefine={onRefine} pending={refining} disabled={disabled&&!refining}/>}
   photos={<CoinResultPhotos photos={photos} originalFaces={originalFaces} busy={studioBusy}/>}>{children}</CoinProfile>
  {candidates.length>1&&!saved&&<CoinDisclosure title="Other possible matches" icon={<Scale size={18} aria-hidden="true"/>}><fieldset disabled={disabled}><legend className="np-muted">Choose the closest match to your photographs.</legend>{candidates.map((item,index)=><label className="np-option" key={index}><input type="radio" name="np-candidate" checked={selected===index} onChange={()=>onSelect(index)}/><span>{resultTitle(item)}</span></label>)}</fieldset></CoinDisclosure>}
  {photoOptions&&!studioBusy&&<CoinDisclosure title="Photograph options" icon={<Camera size={18} aria-hidden="true"/>}>
   <p>Your original photographs are retained.</p>
   {photos.filter(photo=>photo.prepared&&photo.src).map(photo=><button key={photo.label} type="button" className="np-text-action" onClick={()=>setOriginalFaces(faces=>faces.includes(photo.label)?faces.filter(face=>face!==photo.label):[...faces,photo.label])}>{photo.label}: {originalFaces.includes(photo.label)?'View prepared photo':'View original'}</button>)}
   {onPrepare&&!saved&&<button type="button" className="np-text-action" disabled={disabled} onClick={onPrepare}><RefreshCw size={16} aria-hidden="true"/>Retry background removal</button>}
   {(studioMessage||photos.some(photo=>photo.engine))&&<details className="np-photo-diagnostics"><summary>Processing details</summary>{studioMessage&&<p>{studioMessage}</p>}{photos.filter(photo=>photo.engine).map(photo=><p key={photo.label}>{photo.label}: {photo.engine}</p>)}</details>}
  </CoinDisclosure>}
  {error&&<p className="np-caution" role="alert"><AlertCircle size={18} aria-hidden="true"/>{error}</p>}
  <div className="np-action-spacer"/>
  <footer className="np-result-actions">{saved?<><button type="button" className="np-primary" onClick={onAnother}>Identify another coin</button><Link className="np-secondary" to={collectionHref}>View saved coin</Link>{account.scope&&sellerAllowed(account.scope)&&(sellingReady?<a className="np-secondary" href={sellCoinHref(collectionHref.split('/').pop()!)}>Sell coin</a>:<p role="status" className="text-sm">Finishing photo associations…</p>)}</>:<>
   <button type="button" className="np-primary" disabled={!hasCandidate||saving||refining} onClick={onSave}><Plus size={19} aria-hidden="true"/>{refining?'Refining…':saving?'Saving…':saveLabel||'Add to collection'}</button>
   {onPrecision&&!locked&&<button type="button" className="np-secondary" onClick={onPrecision} disabled={disabled}>{diameter?'Retake precision diameter':'Add precision diameter'}</button>}
   <div className="np-retake-controls">{retakeOptions&&onRetake&&<div className="np-retake-options"><button type="button" className="np-secondary" disabled={disabled} onClick={()=>{setRetakeOptions(false);onRetake('Obverse');}}>Retake obverse</button><button type="button" className="np-secondary" disabled={disabled} onClick={()=>{setRetakeOptions(false);onRetake('Reverse');}}>Retake reverse</button></div>}<button type="button" className="np-secondary" onClick={onRetake?()=>setRetakeOptions(value=>!value):onBack} disabled={disabled} aria-expanded={onRetake?retakeOptions:undefined}>{retakeOptions&&onRetake?'Cancel':'Retake photographs'}</button></div>
  </>}</footer>
 </section>;
}
