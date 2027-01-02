import { LAUNCH } from '@/constants/launch';
import {getBackend} from '@/lib/backend';
import {verifyScope,type Scope} from '@/lib/sharedCoins';
import {auctionEndpoint,auctionHandlerRevision,auctionResearchRevision,AUCTION_RUNTIME_REVISION,auctionDeadline,reportedAuctionJob} from '@/shared/auctionPipeline';
export type AuctionData=Record<string,any>;
const READ_ONLY_AUCTION_ROUTES=new Set(['auction_status','auction_search','auction_lot']);
export function auctionCapability(health:AuctionData):string|null{
 if(health.handlerRevision!==auctionHandlerRevision||health.webDiscoveryRevision!==auctionResearchRevision||health.runtimeRevision!==AUCTION_RUNTIME_REVISION)return 'The deployed SWISH auction engine revision does not match the reviewed shared pipeline. Refresh is disabled until deployment is verified.';
 if(health.backgroundAvailable!==true)return 'The shared background worker is unavailable. Retained catalogue leads are still shown.';
 return null;
}
export async function sharedAuctionRequest(scope:Scope,route:string,input:AuctionData={}):Promise<AuctionData>{
 if(!LAUNCH.opportunitiesEnabled)throw new Error('Auction opportunities are paused for the collector release.');
 if(!READ_ONLY_AUCTION_ROUTES.has(route)&&!LAUNCH.opportunityResearchEnabled)throw new Error('New auction research and workspace changes are paused; existing shared opportunities remain available to review.');
 if(scope.collector&&!READ_ONLY_AUCTION_ROUTES.has(route))throw new Error('Auction research requires an authorised SWISH coin administrator.');
 await verifyScope(scope);
 const {data,error}=await auctionDeadline(getBackend().functions.invoke(auctionEndpoint,{body:{...input,route,tenantId:scope.tenantId}}),30000,()=>new Error('Auction response timed out; stored work may still be running. Read existing job status before retrying.'));
 await verifyScope(scope);
 if(error){
  let message=error.message;const response=(error as any).context;
  if(response instanceof Response){try{const body=await auctionDeadline(response.clone().json(),3000,()=>new Error('Response timed out'));message=[body.code,body.error].filter(Boolean).join(': ')||message;}catch{/* retain original */}message='HTTP '+response.status+': '+message;}
  throw new Error(message);
 }
 if(data?.error)throw new Error([data.code,data.error].filter(Boolean).join(': '));
 if(!data||data.handlerRevision!==auctionHandlerRevision)throw new Error('Expected shared Auction Engine v3 is not deployed.');
 return data;
}
export function latestAuctionJob(health:AuctionData){return reportedAuctionJob((health.jobs??[]).find((j:any)=>['discover','refresh'].includes(j.kind)&&Date.now()-Date.parse(j.created_at??'')<21600000));}
export function publicHttps(value:unknown):string|undefined{try{const url=new URL(String(value));return url.protocol==='https:'&&!url.username&&!url.password?url.href:undefined;}catch{return undefined;}}
export function auctionMoney(v:unknown){return typeof v==='number'&&Number.isFinite(v)?'£'+v.toFixed(2):'Unavailable';}
