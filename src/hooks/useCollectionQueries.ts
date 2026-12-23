import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { readCoinsForScope, readCollectorPage, readCollectorSummary, type Scope } from '@/lib/sharedCoins';
import type { CollectionPage } from '@/lib/collectionCache';
const CACHE_OPTIONS={retry:false,staleTime:300000,gcTime:1800000,refetchOnWindowFocus:false,refetchOnReconnect:true} as const;
export function useCollectionInventory(scope:Scope|null){
 const key=['shared-coins',scope?.userId,scope?.tenantId];
 const q=useQuery({queryKey:key,queryFn:()=>readCoinsForScope(scope!),enabled:!!scope&&!scope.collector,...CACHE_OPTIONS});
 const paged=useInfiniteQuery({queryKey:[...key,'pages'],enabled:!!scope?.collector,initialPageParam:0,
  queryFn:async({pageParam}):Promise<CollectionPage>=>{const rows=await readCollectorPage(scope!,pageParam);return {rows,nextOffset:rows.length===40?pageParam+rows.length:undefined};},
  getNextPageParam:last=>last.nextOffset,...CACHE_OPTIONS});
 return {q,paged};
}
export function useCollectionSummary(scope:Scope|null){
 return useQuery({queryKey:['shared-coins',scope?.userId,scope?.tenantId,'summary'],enabled:!!scope?.collector,queryFn:()=>readCollectorSummary(scope!),...CACHE_OPTIONS});
}
