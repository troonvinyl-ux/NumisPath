import { useEffect,useRef,useState,useCallback } from 'react';
import { prepareSharedCoin as prepareLocalCoin } from '@/lib/sharedEdgeCoin';
import type {LocalCoinAttempt} from '@/types/localCoinPhoto';
type Source=string|Blob;
type Job={source:Source;promise:Promise<LocalCoinAttempt>};
type State={source?:Source;busy:boolean;result?:LocalCoinAttempt};
// Decode and mask only one full-resolution face at a time. Mobile Safari can
// exhaust its canvas/worker memory when both original rasters are live together.
let studioQueue:Promise<unknown>=Promise.resolve();
function enqueueStudio<T>(work:()=>Promise<T>):Promise<T>{
 const next=studioQueue.then(work,work);studioQueue=next.then(()=>undefined,()=>undefined);return next;
}
/** Launch each face as soon as its original capture arrives; obsolete
 * captures cancel their worker and revoke only their own preview URL. */
export function useCoinStudio(source?:Source){
 const [state,setState]=useState<State>({busy:false}),[retryKey,setRetryKey]=useState(0);
 const job=useRef<Job>();
 useEffect(()=>{
  if(!source){job.current=undefined;setState({busy:false});return;}
  const controller=new AbortController();let active=true,ownedUrl:string|undefined;
  setState({source,busy:true});
  const promise=enqueueStudio(async():Promise<LocalCoinAttempt>=>{
   try{
    const signal=controller.signal;
    if(signal.aborted)return {status:'fallback',message:'Previous capture discarded.'};
    let file:Blob;
    if(source instanceof Blob)file=source;
    else{const response=await fetch(source,{signal});if(!response.ok)throw new Error('Photograph unavailable');file=await response.blob();}
    const first=await prepareLocalCoin(file,signal);
    if(first.status==='ready'||signal.aborted||first.retryDirect===false)return first;
    // Retry this face alone through the same frozen raster engine, bypassing
    // the worker/transfer path. Never accept an unvalidated outline.
    return await prepareLocalCoin(file,signal,'direct');
   }catch(error){return {status:'fallback',message:error instanceof Error?error.message:'Original retained.'};}
  }).then(result=>{
   if(result.status==='ready'){
    if(!active){URL.revokeObjectURL(result.url);return {status:'fallback',message:'Previous capture discarded.'} as LocalCoinAttempt;}
    ownedUrl=result.url;
   }
   if(active)setState({source,busy:false,result});
   return result;
  });
  job.current={source,promise};
  return ()=>{active=false;controller.abort();if(ownedUrl)URL.revokeObjectURL(ownedUrl);if(job.current?.promise===promise)job.current=undefined;};
 },[source,retryKey]);
 const settle=useCallback((expected?:Source)=>expected&&job.current?.source===expected?job.current.promise:Promise.resolve(undefined),[]);
 const retry=useCallback(()=>setRetryKey(n=>n+1),[]);
 const current=state.source===source?state:{busy:!!source};
 return {...current,retry,settle};
}
