// Shared read-only runtime reporting. No provider calls, database writes or paid retries.
export const AUCTION_RUNTIME_REVISION='auction-runtime-recovery-20261226-v1';
export const AUCTION_JOB_RESPONSE_LIMIT_MS=120000;
/** AbortSignal alone cannot bound transports that ignore abort, including response-body reads. */
export async function auctionDeadline<T>(work:Promise<T>,milliseconds:number,onTimeout:()=>Error):Promise<T>{
 let timer:ReturnType<typeof setTimeout>|undefined;
 const timeout=new Promise<never>((_resolve,reject)=>{timer=setTimeout(()=>reject(onTimeout()),milliseconds);});
 try{return await Promise.race([work,timeout]);}finally{if(timer!==undefined)clearTimeout(timer);}
}
/** A stale worker is not an endless search. Preserve the stored status and all retained evidence. */
export function reportedAuctionJob(job:any,now=Date.now()){
 if(!job||!['discover','refresh'].includes(job.kind)||!['queued','processing'].includes(job.status))return job;
 const started=Date.parse(job.created_at??''),lease=Date.parse(job.lease_until??'');
 const exceeded=Number.isFinite(started)&&now-started>=AUCTION_JOB_RESPONSE_LIMIT_MS;
 const expired=job.status==='processing'&&Number.isFinite(lease)&&lease<=now;
 if(!exceeded&&!expired)return job;
 const code=job.status==='queued'?'AUCTION_WORKER_NOT_STARTED':'AUCTION_RESEARCH_WORKER_TIMEOUT';
 const message=job.status==='queued'?'The retained research job did not start within two minutes. Refresh can request a new bounded job; no automatic paid retry was made.':'The research worker did not return a result within two minutes. Previous evidence is retained. Refresh can request a new bounded job; no automatic paid retry was made.';
 return {...job,persistedStatus:job.status,status:'failed',stage:'worker_unavailable',error_code:job.error_code??code,recoveryRequired:true,result:{...job.result,blocked:true,blockerCode:job.error_code??code,message,error:message,researchMode:'native_google_search',researchExecuted:false,checkpointPending:false,paidReplayAllowed:false}};
}
