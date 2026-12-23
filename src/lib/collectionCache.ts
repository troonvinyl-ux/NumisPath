import type { InfiniteData, QueryClient } from '@tanstack/react-query';
import type { CoinEntry, Scope } from '@/lib/sharedCoins';
import { coinQuantity, recordedCoinEstimate } from '@/lib/collectionValuation';
export interface CollectionSummary { count:number; estimates:Record<string,number>; recent:CoinEntry[] }
export interface CollectionPage { rows:CoinEntry[]; nextOffset?:number }
const fingerprint=(entry:CoinEntry|null)=>entry?JSON.stringify([entry.id,entry.item,entry.listing]):'deleted';
/** Preserve the server's has-more flag while adjusting offsets after local verified mutations. */
export function patchCollectionPages(old:InfiniteData<CollectionPage,number>,id:string,previous:CoinEntry|null,next:CoinEntry|null):InfiniteData<CollectionPage,number>{
 const exists=old.pages.some(page=>page.rows.some(row=>row.id===id));
 const changed=old.pages.map(page=>({...page,rows:page.rows.flatMap(row=>row.id===id?next?[next]:[]:[row])}));
 if(next&&!exists&&!previous&&changed.length)changed[0].rows.unshift(next);
 let offset=0;const pageParams:number[]=[];
 const pages=changed.map(page=>{pageParams.push(offset);offset+=page.rows.length;return {...page,nextOffset:page.nextOffset===undefined?undefined:offset};});
 return {pages,pageParams};
}
/** Only update the current authenticated tenant; no persisted private-data cache. */
export async function updateCollectionCache(qc:QueryClient,scope:Scope,previous:CoinEntry|null,next:CoinEntry|null){
 const key=['shared-coins',scope.userId,scope.tenantId],id=next?.id??previous?.id;
 if(!id)return;
 const current=()=>{const workspace=qc.getQueryData<Scope>(['account-coin-workspace',scope.userId]);return workspace?.userId===scope.userId&&workspace.tenantId===scope.tenantId;};
 if(!current())return;
 await qc.cancelQueries({queryKey:key});
 if(!current())return; // Sign-out/account switch may have happened during cancellation.
 if(!scope.collector){void qc.invalidateQueries({queryKey:key});return;}
 const marker=['collection-mutation',scope.userId,scope.tenantId,id],signature=fingerprint(next);
 if(qc.getQueryData<string>(marker)===signature)return;
 const cached=qc.getQueryData<CoinEntry|null>([...key,'detail',id])
  ??qc.getQueryData<InfiniteData<CollectionPage,number>>([...key,'pages'])?.pages.flatMap(page=>page.rows).find(row=>row.id===id)
  ??qc.getQueryData<CoinEntry[]>([...key,'recent'])?.find(row=>row.id===id)
  ??qc.getQueryData<CoinEntry[]>(key)?.find(row=>row.id===id)
  ??qc.getQueryData<CollectionSummary>([...key,'summary'])?.recent.find(row=>row.id===id);
 // A second background update may arrive with an older component snapshot.
 // Prefer the most recently verified cached record to avoid applying a delta twice.
 const before=cached??previous??null;
 const replace=(rows:CoinEntry[])=>rows.flatMap(row=>row.id===id?next?[next]:[]:[row]);
 qc.setQueryData<CoinEntry|null>([...key,'detail',id],next);
 qc.setQueryData<InfiniteData<CollectionPage,number>>([...key,'pages'],old=>old?patchCollectionPages(old,id,before,next):old);
 qc.setQueryData<CoinEntry[]>(key,old=>old?next&&!before&&!old.some(row=>row.id===id)?[next,...old]:replace(old):old);
 const updateRecent=(rows:CoinEntry[])=>{const recent=replace(rows);if(next&&!before&&!recent.some(row=>row.id===id))recent.unshift(next);return recent.slice(0,2);};
 qc.setQueryData<CoinEntry[]>([...key,'recent'],old=>old?updateRecent(old):old);
 const delta=(next?coinQuantity(next.item):0)-(before?coinQuantity(before.item):0);
 qc.setQueryData<CollectionSummary>([...key,'summary'],old=>{
  if(!old)return old;
  const estimates={...old.estimates};
  for(const [entry,sign] of [[before,-1],[next,1]] as const){
   if(!entry)continue;const estimate=recordedCoinEstimate(entry.item);
   if(estimate.value===undefined)continue;const currency=estimate.currency||'Currency unknown';
   const total=(estimates[currency]||0)+sign*estimate.value*coinQuantity(entry.item);
   if(total>0)estimates[currency]=total;else delete estimates[currency];
  }
  return {...old,count:Math.max(0,old.count+delta),estimates,recent:updateRecent(old.recent)};
 });
 qc.setQueryData<Scope>(['account-coin-workspace',scope.userId],old=>old?.tenantId===scope.tenantId&&old.collector?{...old,collector:{...old.collector,used:Math.max(0,old.collector.used+delta)}}:old);
 qc.setQueryData(marker,signature);
}
