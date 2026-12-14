import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getBackend } from '@/lib/backend';
import { useAccount } from '@/contexts/AccountContext';
export default function Account(){
 const a=useAccount(),user=a.session?.user;
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const profile=useQuery({queryKey:['account-profile',user?.id],enabled:!!user,retry:false,queryFn:async()=>{const {data,error}=await getBackend().from('profiles').select('full_name').eq('id',user!.id).maybeSingle();if(error)throw error;return data;}});
 const logout=async()=>{setBusy(true);setMessage('');try{await a.signOut();}catch(e){setMessage(e instanceof Error?e.message:String(e));}finally{setBusy(false);}};
 return <><p className="eyebrow">One account across SWISH</p><h1 className="page-title mt-3">Your account</h1><div className="panel mt-6 space-y-4 p-6"><h2 className="font-serif text-2xl">{profile.data?.full_name||String(user?.user_metadata?.full_name||'SWISH account')}</h2><p>{user?.email}</p>{profile.isError&&<p role="alert">Profile could not be loaded: {profile.error.message}</p>}<p>Authentication: {user?'Signed in':'Not signed in'}</p>{a.scope&&<><p>Verified role: {a.scope.owner?'Platform owner':'Subscriber / member'}</p><p>Coin entitlement: {a.scope.nicheIds?.includes('coins')?'Verified':'Not verified'}</p></>}<p>Coin workspace: {a.workspaceLoading?'Checking…':a.scope?'Verified':'Not verified'}</p>{a.workspaceError&&<p role="alert">{a.workspaceError}</p>}<div className="flex flex-wrap gap-3"><button className="secondary-button" onClick={a.retryWorkspace} disabled={a.workspaceLoading}>Retry workspace</button>{a.scope&&<Link className="primary-button" to="/app/collection">My collection</Link>}<button className="secondary-button" onClick={()=>void logout()} disabled={busy}>Sign out</button></div>{message&&<p role="alert">{message}</p>}</div></>;
}
