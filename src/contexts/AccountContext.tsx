import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getBackend, getBackendAsync } from '@/lib/backend';
import { coinScope, type Scope } from '@/lib/sharedCoins';

interface AccountState {session:Session|null;loading:boolean;error:string;recovery:boolean;finishRecovery:()=>void;beginRecovery:()=>void;scope:Scope|null;workspaceLoading:boolean;workspaceError:string;retryWorkspace:()=>Promise<{error:Error|null;data?:Scope}>;signOut:()=>Promise<void>}
const AccountContext=createContext<AccountState|null>(null);
export const useAccount=()=>{const state=useContext(AccountContext);if(!state)throw new Error('Account provider missing');return state;};
export function AccountProvider({children}:{children:ReactNode}){
 const qc=useQueryClient(),previous=useRef<string|null|undefined>(undefined);
 const [session,setSession]=useState<Session|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[recovery,setRecovery]=useState(false);
 useEffect(()=>{let active=true,revision=0,unsubscribe:undefined|(()=>void);
  void (async()=>{try{
   const sb=await getBackendAsync();if(!active)return;
   const apply=(next:Session|null)=>{if(!active)return;const id=next?.user.id??null;if(previous.current!==id){if(previous.current!==undefined)qc.clear();previous.current=id;}setSession(next);setError('');setLoading(false);};
   const {data:{subscription}}=sb.auth.onAuthStateChange((event,next)=>{revision++;if(active){if(event==='PASSWORD_RECOVERY')setRecovery(true);if(event==='SIGNED_OUT')setRecovery(false);apply(next);}});
   unsubscribe=()=>subscription.unsubscribe();
   const before=revision;const {data,error}=await sb.auth.getSession();if(!active||revision!==before)return;if(error){setError(error.message);setLoading(false);}else apply(data.session);
  }catch(e){if(active){setError(e instanceof Error?e.message:String(e));setLoading(false);}}})();
  return()=>{active=false;unsubscribe?.();};
 },[qc]);
 const workspace=useQuery({queryKey:['account-coin-workspace',session?.user.id],enabled:!!session&&!recovery,retry:false,staleTime:300000,gcTime:1800000,refetchOnWindowFocus:false,queryFn:coinScope});
 const signOut=async()=>{const {error}=await getBackend().auth.signOut({scope:'local'});if(error)throw error;qc.clear();};
 return <AccountContext.Provider value={{session,loading,error,recovery,finishRecovery:()=>setRecovery(false),beginRecovery:()=>setRecovery(true),scope:workspace.data?.userId===session?.user.id?workspace.data??null:null,workspaceLoading:!!session&&!recovery&&(workspace.isPending||(!workspace.data&&workspace.isFetching)),workspaceError:workspace.error?.message||'',retryWorkspace:()=>workspace.refetch(),signOut}}>{children}</AccountContext.Provider>;
}

