import { useEffect,useRef,useState,useCallback } from 'react';
import { prepareLocalCoin,type LocalCoinAttempt } from '@/lib/localCoinPhoto';
type Source=string|Blob;
type Job={source:Source;promise:Promise<LocalCoinAttempt>};
type State={source?:Source;busy:boolean;result?:LocalCoinAttempt};
/** Launch each face as soon as its original capture arrives; obsolete
 * captures cancel their worker and revoke only their own preview URL. */
export function useCoinStudio(source?:Source){
 const [state,setState]=useState<State>({busy:false}),[retryKey,setRetryKey]=useState(0);
 const job=useRef<Job>();
 useEffect(()=>{
  if(!source){job.current=undefined;setState({busy:false});return;}
  const controller=new AbortController();let active=true,ownedUrl:string|undefined;
  setState({source,busy:true});
  const promise=(async():Promise<LocalCoinAttempt>=>{
   try{if(source instanceof Blob)return await prepareLocalCoin(source,controller.signal);const response=await fetch(source,{signal:controller.signal});if(!response.ok)throw new Error('Photograph unavailable');return await prepareLocalCoin(await response.blob(),controller.signal);}
   catch(error){return {status:'fallback',message:error instanceof Error?error.message:'Original retained.'};}
  })().then(result=>{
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
