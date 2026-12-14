import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getBackend } from '@/lib/backend';
import { coinScope, type Scope } from '@/lib/sharedCoins';

interface AccountState {session:Session|null;loading:boolean;error:string;recovery:boolean;finishRecovery:()=>void;scope:Scope|null;workspaceLoading:boolean;workspaceError:string;retryWorkspace:()=>void;signOut:()=>Promise<void>}
const AccountContext=createContext<AccountState|null>(null);
export const useAccount=()=>{const state=useContext(AccountContext);if(!state)throw new Error('Account provider missing');return state;};
export function AccountProvider({children}:{children:ReactNode}){
 const qc=useQueryClient(),previous=useRef<string|null|undefined>(undefined);
 const [session,setSession]=useState<Session|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[recovery,setRecovery]=useState(false);
 useEffect(()=>{let active=true,revision=0;try{const sb=getBackend();
  const apply=(next:Session|null)=>{if(!active)return;const id=next?.user.id??null;if(previous.current!==id){qc.clear();previous.current=id;}setSession(next);setError('');setLoading(false);};
  const {data:{subscription}}=sb.auth.onAuthStateChange((event,next)=>{revision++;if(active){if(event==='PASSWORD_RECOVERY')setRecovery(true);if(event==='SIGNED_OUT')setRecovery(false);apply(next);}});
  const before=revision;void sb.auth.getSession().then(({data,error})=>{if(!active||revision!==before)return;if(error){setError(error.message);setLoading(false);}else apply(data.session);}).catch(e=>{if(active&&revision===before){setError(String(e));setLoading(false);}});
  return()=>{active=false;subscription.unsubscribe();};
 }catch(e){setError(e instanceof Error?e.message:String(e));setLoading(false);return()=>{active=false;};}},[qc]);
 const workspace=useQuery({queryKey:['account-coin-workspace',session?.user.id],enabled:!!session&&!recovery,retry:false,staleTime:60000,refetchOnWindowFocus:true,refetchOnReconnect:true,refetchInterval:240000,queryFn:coinScope});
 const signOut=async()=>{const {error}=await getBackend().auth.signOut({scope:'local'});if(error)throw error;qc.clear();setSession(null);};
 return <AccountContext.Provider value={{session,loading,error,recovery,finishRecovery:()=>setRecovery(false),scope:workspace.data?.userId===session?.user.id?workspace.data??null:null,workspaceLoading:!!session&&!recovery&&workspace.isPending,workspaceError:workspace.error?.message||'',retryWorkspace:()=>void workspace.refetch(),signOut}}>{children}</AccountContext.Provider>;
}
