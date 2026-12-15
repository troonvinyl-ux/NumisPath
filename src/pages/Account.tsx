import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAccount } from '@/contexts/AccountContext';
export default function Account(){
 const a=useAccount(),user=a.session?.user;
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 // SWISH main template/auth/supabase/service.ts maps the authenticated session
 // directly into AuthUser. Display metadata is never an authorization grant.
 const username=user ? user.user_metadata?.username || user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split('@')[0] || `user_${user.id.slice(0,8)}` : 'SWISH account';
 const logout=async()=>{setBusy(true);setMessage('');try{await a.signOut();}catch(e){setMessage(e instanceof Error?e.message:String(e));}finally{setBusy(false);}};
 return <><p className="eyebrow">One account across SWISH</p><h1 className="page-title mt-3">Your account</h1><div className="panel mt-6 space-y-4 p-6"><h2 className="font-serif text-2xl">{String(username)}</h2><p>{user?.email}</p><p>Authentication: {user?'Signed in':'Not signed in'}</p>{a.scope&&<><p>Verified role: {a.scope.owner?'Platform owner':'Subscriber / member'}</p><p>Coin entitlement: {a.scope.nicheIds?.includes('coins')?'Verified':'Not verified'}</p></>}<p>Coin workspace: {a.workspaceLoading?'Checking…':a.scope?'Verified':'Not verified'}</p>{a.workspaceError&&<p role="alert">{a.workspaceError}</p>}<div className="flex flex-wrap gap-3"><button className="secondary-button" onClick={a.retryWorkspace} disabled={a.workspaceLoading}>Retry workspace</button>{a.scope&&<Link className="primary-button" to="/app/collection">My collection</Link>}<button className="secondary-button" onClick={()=>void logout()} disabled={busy}>Sign out</button></div>{message&&<p role="alert">{message}</p>}</div></>;
}
