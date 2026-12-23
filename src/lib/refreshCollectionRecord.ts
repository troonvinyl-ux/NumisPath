import type { QueryClient } from '@tanstack/react-query';
import { readCollectorDetail,type CoinEntry,type Scope } from '@/lib/sharedCoins';
import { updateCollectionCache } from '@/lib/collectionCache';
/** One verified record read replaces whole-collection invalidation after a mutation. */
export async function refreshCollectionRecord(qc:QueryClient,scope:Scope,id:string,previous:CoinEntry|null=null){
 const workspace=qc.getQueryData<Scope>(['account-coin-workspace',scope.userId]);
 if(workspace?.userId!==scope.userId||workspace.tenantId!==scope.tenantId)return;
 if(!scope.collector){await qc.invalidateQueries({queryKey:['shared-coins',scope.userId,scope.tenantId]});return;}
 const next=await readCollectorDetail(scope,id);
 if(!next)throw new Error('Saved coin readback unavailable. Refresh the collection to retry.');
 await updateCollectionCache(qc,scope,previous,next);
}
