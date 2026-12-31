import type { QueryClient } from '@tanstack/react-query';
import { readCollectorDetail,type CoinEntry,type Scope } from '@/lib/sharedCoins';
import { updateCollectionCache } from '@/lib/collectionCache';
/** One verified record read replaces whole-collection invalidation after a mutation. */
export async function refreshCollectionRecord(qc:QueryClient,scope:Scope,id:string,previous:CoinEntry|null=null){
 const workspace=qc.getQueryData<Scope>(['account-coin-workspace',scope.userId]);
 if(workspace?.userId!==scope.userId||workspace.tenantId!==scope.tenantId)return;
 const next=await readCollectorDetail(scope,id);
 if(!next)throw new Error('Saved coin readback unavailable. Refresh the collection to retry.');
 if(!scope.collector){
  const key=['shared-coins',scope.userId,scope.tenantId];
  const present=qc.getQueryData<Scope>(['account-coin-workspace',scope.userId]);
  if(present?.tenantId!==scope.tenantId)return;
  await qc.cancelQueries({queryKey:key});
  if(qc.getQueryData<Scope>(['account-coin-workspace',scope.userId])?.tenantId!==scope.tenantId)return;
  qc.setQueryData<CoinEntry|null>([...key,'detail',id],next);
  qc.setQueryData<CoinEntry[]>(key,rows=>rows?.map(row=>row.id===id?{...row,item:next.item}:row));
  return;
 }
 await updateCollectionCache(qc,scope,previous,next);
}
