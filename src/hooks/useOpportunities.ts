import { useState,useEffect,useRef,useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAccount } from '@/contexts/AccountContext';
import { readOpportunityState,persistOpportunityState } from '@/lib/opportunities/api';
import type { EngineState } from '@/types/opportunities';
export function useOpportunities(){
 const account=useAccount(),scope=account.scope;
 const query=useQuery({queryKey:['opportunity-workspace',scope?.userId,scope?.tenantId],enabled:!!scope,queryFn:()=>readOpportunityState(scope!),retry:false,staleTime:300000,refetchOnWindowFocus:false});
 const [state,setState]=useState<EngineState>(),[saving,setSaving]=useState(false),[dirty,setDirty]=useState(false);const version=useRef(0),serverRevision=useRef(0),hydratedKey=useRef(''),key=(scope?.userId||'')+'|'+(scope?.tenantId||'');
 useEffect(()=>{hydratedKey.current=key;serverRevision.current=query.data?.revision||0;setState(query.data?.state);setDirty(false);},[query.data,key]);
 const update=useCallback((change:(s:EngineState)=>EngineState)=>{version.current++;setState(s=>s?change(s):s);setDirty(true);},[]);
 const save=async()=>{if(!scope||!state||saving)return;if(!query.data?.durable){toast.warning('Session-only workspace. Export your work; the SWISH migration is not applied.');return;}const revision=version.current;setSaving(true);await persistOpportunityState(scope,state,serverRevision.current).then(nextRevision=>{serverRevision.current=nextRevision;if(version.current===revision)setDirty(false);toast.success('Opportunity workspace saved.');}).catch(e=>toast.error(e.message)).finally(()=>setSaving(false));};
 return {account,scope,query,state:hydratedKey.current===key?state:undefined,update,save,saving,dirty,durable:query.data?.durable,reason:query.data?.reason};
}
