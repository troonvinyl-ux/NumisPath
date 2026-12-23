import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {useQueryClient} from '@tanstack/react-query';
import {useAccount} from '@/contexts/AccountContext';
import {coinScope,identifyCoin,saveCoin,saveHooverStudio,type RecordData} from '@/lib/sharedCoins';
import {prepareOriginal,prepareCoinIdentification,isCollectionPhotoCopy} from '@/lib/photography';
import {prepareSharedCoin as prepareLocalCoin} from '@/lib/sharedEdgeCoin';
import type {LocalCoinAttempt} from '@/types/localCoinPhoto';
import {refreshCollectionRecord} from '@/lib/refreshCollectionRecord';

type Job={id:string;faces:File[];status:'queued'|'processing'|'review'|'failed'|'saving'|'saved';result?:Awaited<ReturnType<typeof identifyCoin>>;prepared?:LocalCoinAttempt[];error?:string;chosen?:number;saveStarted?:boolean};
const fresh=(faces:File[]):Job=>({id:crypto.randomUUID(),faces,status:'queued'});
const title=(c:RecordData|undefined)=>String(c?.title||c?.canonicalTitle||c?.denomination||'Unidentified coin');
function GalleryPreview({file}:{file:File}){
 const [url,setUrl]=useState('');
 useEffect(()=>{const object=URL.createObjectURL(file);setUrl(object);return()=>URL.revokeObjectURL(object);},[file]);
 return url?<img src={url} loading="lazy" decoding="async" alt="" className="h-12 w-12 shrink-0 rounded object-cover"/>:null;
}
export default function BatchGallery(){
 const account=useAccount(),qc=useQueryClient(),[jobs,setJobs]=useState<Job[]>([]),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[files,setFiles]=useState<File[]>([]);
 const alive=useRef(true),controller=useRef<AbortController>(),lock=useRef(false),urls=useRef(new Set<string>());
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;controller.current?.abort();for(const url of urls.current)URL.revokeObjectURL(url);urls.current.clear();};},[]);
 const patch=(id:string,change:Partial<Job>)=>{if(alive.current)setJobs(old=>old.map(j=>j.id===id?{...j,...change}:j));};
 const add=(incoming:File[])=>{const supported=incoming.filter(file=>(['image/jpeg','image/png','image/webp','image/heic','image/heif'].includes(file.type)||!file.type)&&file.size>0&&file.size<=20*1024*1024);setFiles(old=>[...old,...supported]);setMessage(supported.length!==incoming.length?'Some photos were skipped. Choose supported images up to 20 MB.':'');};
 const move=(index:number,delta:number)=>setFiles(old=>{const next=[...old],other=index+delta;if(other>=0&&other<next.length)[next[index],next[other]]=[next[other],next[index]];return next;});
 const makePairs=()=>{const pairs:Job[]=[];for(let i=0;i+1<files.length;i+=2)pairs.push(fresh(files.slice(i,i+2)));setJobs(old=>[...old,...pairs]);setFiles(files.length%2?files.slice(-1):[]);};
 const run=async(action:'identify'|'save',selected:Job[])=>{
  if(lock.current||!selected.length)return;lock.current=true;setBusy(true);setMessage('');const abort=new AbortController();controller.current=abort;
  try{
   for(const job of selected){
    if(abort.signal.aborted||!alive.current)break;
    try{
     if(action==='identify'){
      patch(job.id,{status:'processing',error:undefined});
      const evidence:Awaited<ReturnType<typeof prepareOriginal>>[]=[];const prepared:LocalCoinAttempt[]=[];
      try{
       const faces=await Promise.allSettled(job.faces.map(face=>prepareOriginal(face)));
       for(const face of faces)if(face.status==='fulfilled')evidence.push(face.value);
       const failed=faces.find(face=>face.status==='rejected');if(failed?.status==='rejected')throw failed.reason;
       if(abort.signal.aborted)break;
       patch(job.id,{faces:evidence.map(photo=>photo.file)});
       // Both faces prepare concurrently; shared identification runs alongside cutouts.
       const cuts=Promise.all(evidence.map(async photo=>{
        const cut=await prepareLocalCoin(photo.file,abort.signal).catch((error:unknown):LocalCoinAttempt=>({status:'fallback',message:error instanceof Error?error.message:'Photo processing unavailable. Original retained.'}));
        if(cut.status==='ready'){urls.current.add(cut.url);if(!alive.current)URL.revokeObjectURL(cut.url);}return cut;
       }));
       try{
        const [{images,numistaImages},scope]=await Promise.all([prepareCoinIdentification(evidence[0],evidence[1]),account.scope?Promise.resolve(account.scope):coinScope()]);
        const result=await identifyCoin(scope,images,undefined,undefined,false,'',numistaImages);
        prepared.push(...await cuts);
        patch(job.id,{status:'review',result,prepared,chosen:0,error:prepared.some(p=>p.status==='fallback')?'One or both cutouts failed. Originals are retained.':undefined});
       }finally{if(!prepared.length)prepared.push(...await cuts);patch(job.id,{prepared});}
      }finally{for(const photo of evidence)URL.revokeObjectURL(photo.original);}
     }else{
      if(!job.result||!job.prepared)continue;
      patch(job.id,{status:'saving',saveStarted:true,error:undefined});
      const scope=account.scope??await coinScope(),candidate=job.result.candidates[job.chosen||0];
      let archiveWarning='';
      const id=await saveCoin(scope,job.id,candidate,job.result.raw,job.result.specialistId,job.faces,undefined,undefined,undefined,message=>{archiveWarning=message;});
      const slots=job.prepared.flatMap((photo,index)=>photo.status==='ready'?[{index,photo,original:job.faces[index]}]:[]);
      let preparedWarning=slots.length<2?'Saved; one or both processed photos unavailable.':'';
      try{if(slots.length)await saveHooverStudio(scope,id,slots);}catch{preparedWarning='Originals saved; processed photos could not be linked.';}
      patch(job.id,{status:'saved',error:[archiveWarning,preparedWarning].filter(Boolean).join(' ')||undefined});
      await refreshCollectionRecord(qc,scope,id).catch(()=>setMessage('Coins saved. Refresh your collection if recent changes are not yet visible.'));
     }
    }catch(error){patch(job.id,{status:'failed',error:error instanceof Error?error.message:'Could not complete this coin.'});}
   }
  }finally{lock.current=false;if(alive.current)setBusy(false);}
 };
 return <div className="space-y-4"><Link className="text-sm text-primary" to="/app/identify">Back to scanner</Link><h1 className="text-2xl font-semibold">Batch gallery upload</h1><p className="text-sm text-muted-foreground">Select all your coin photos in obverse/reverse order. Review pairs before identifying them together.</p>
 <label className="secondary-button w-full cursor-pointer">Choose multiple photos<input className="sr-only" type="file" multiple accept="image/jpeg,image/png,image/webp,image/heic,image/heif" disabled={busy} onChange={e=>{add(Array.from(e.target.files||[]));e.target.value='';}}/></label>
 {message&&<p role="status">{message}</p>}
 {!!files.length&&<section className="panel p-3 space-y-2"><p className="font-medium">{files.length} images · {Math.floor(files.length/2)} complete pairs</p>{files.map((file,index)=><div className="flex items-center gap-2 text-sm" key={index}><GalleryPreview file={file}/><span className="min-w-0 flex-1 truncate">{index%2?'Reverse':'Obverse'} {Math.floor(index/2)+1}: {file.name}</span><button className="secondary-button min-h-11 min-w-11" disabled={busy||index===0} aria-label={'Move '+file.name+' up'} onClick={()=>move(index,-1)}>↑</button><button className="secondary-button min-h-11 min-w-11" disabled={busy||index===files.length-1} aria-label={'Move '+file.name+' down'} onClick={()=>move(index,1)}>↓</button><button className="secondary-button min-h-11" disabled={busy} onClick={()=>setFiles(old=>old.filter((_,i)=>i!==index))}>Remove</button></div>)}<button className="primary-button w-full" disabled={busy||files.length<2} onClick={makePairs}>Confirm pairs</button>{files.length%2===1&&<p className="text-xs text-muted-foreground">The unpaired final photo will remain for the next upload.</p>}</section>}
 {!!jobs.length&&<><div className="flex flex-wrap gap-2"><button className="primary-button" disabled={busy||!jobs.some(j=>j.status==='queued'||j.status==='failed'&&!j.saveStarted)} onClick={()=>void run('identify',jobs.filter(j=>j.status==='queued'||j.status==='failed'&&!j.saveStarted))}>Identify queued coins</button><button className="secondary-button" disabled={busy||!jobs.some(j=>j.status==='review')} onClick={()=>void run('save',jobs.filter(j=>j.status==='review'))}>Save reviewed coins</button></div>
 <p role="status" className="text-sm text-muted-foreground">{jobs.filter(j=>j.status==='saved').length} of {jobs.length} saved{busy?' · processing queue…':''}</p>
 {jobs.map((job,index)=><section className="panel p-4 space-y-3" key={job.id}><div className="flex justify-between gap-2"><h2 className="font-semibold">Coin {index+1}</h2><span className="text-sm capitalize text-primary">{job.status}</span></div><p className="text-xs text-muted-foreground">{job.faces.map(f=>f.name).join(' · ')}</p>{!job.prepared&&<div className="flex gap-2">{job.faces.map((file,i)=><GalleryPreview key={i} file={file}/>)}</div>}<div className="flex gap-2">{job.prepared?.map((p,i)=>p.status==='ready'?<img className="h-28 w-1/2 object-contain coin-photo-surface" key={i} src={p.url} alt={i?'Reverse':'Obverse'}/>:<span key={i} className="text-xs">Cutout unavailable</span>)}</div>
 {job.result&&<label className="block text-sm">Attribution<select className="field" disabled={busy||job.saveStarted} value={job.chosen||0} onChange={e=>patch(job.id,{chosen:Number(e.target.value)})}>{job.result.candidates.map((c,i)=><option key={i} value={i}>{title(c)}</option>)}</select></label>}
 {job.faces.some(isCollectionPhotoCopy)&&<p className="text-xs text-muted-foreground">Large photo saved as a high-quality full-frame JPEG copy.</p>}
 {job.error&&<p role="alert" className="text-sm text-muted-foreground">{job.error}</p>}
 <div className="flex flex-wrap gap-2">{job.status==='queued'&&<><button className="secondary-button" disabled={busy} onClick={()=>patch(job.id,{faces:[...job.faces].reverse()})}>Swap sides</button><button className="secondary-button" disabled={busy} onClick={()=>setJobs(old=>old.filter(j=>j.id!==job.id))}>Remove pair</button></>}
 {job.status==='failed'&&!job.saveStarted&&<><button className="secondary-button" disabled={busy} onClick={()=>void run('identify',[job])}>Retry identification</button>{account.scope?.collector&&job.prepared&&<button className="secondary-button" disabled={busy} onClick={()=>patch(job.id,{status:'review',result:{candidates:[{title:'Unattributed coin',confidence:0,warnings:['Identification not confirmed; review later.']}],raw:{},specialistId:'coins'},chosen:0,error:'Unidentified coin — review later.'})}>Record as unidentified</button>}</>}
 {job.status==='review'&&<button className="primary-button" disabled={busy} onClick={()=>void run('save',[job])}>Save coin</button>}
 {job.status==='failed'&&job.saveStarted&&<button className="secondary-button" disabled={busy} onClick={()=>void run('save',[job])}>Retry same save</button>}</div></section>)}</>}
 <Link className="secondary-button w-full" to="/app/collection">My collection</Link></div>;
}
