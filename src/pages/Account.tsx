import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { useAccount } from '@/contexts/AccountContext';
import { workspaceDiagnostic } from '@/lib/collectionReadDiagnostic';
import LaunchMembership from '@/components/features/LaunchMembership';
export default function Account(){
 const a=useAccount(),user=a.session?.user,[busy,setBusy]=useState(false),[error,setError]=useState('');
 const logout=async()=>{setBusy(true);setError('');await a.signOut().catch(()=>{setError('Could not sign out.');toast.error('Could not sign out.');});setBusy(false);};
 return <div className="space-y-3"><h1 className="text-2xl font-semibold">Account</h1><div className="grid gap-3 lg:grid-cols-2"><section className="panel space-y-3 p-4"><p className="break-words font-medium">{user?.email}</p><p className="text-sm text-muted-foreground">{user?.email_confirmed_at?'Email verified':'Verify email'}</p><p className="text-sm">{a.workspaceLoading?'Checking membership…':a.scope?'Membership active':'Membership not verified'}</p>{a.workspaceError&&<p className="text-sm" role="alert">{workspaceDiagnostic(a.workspaceError,!!user?.email_confirmed_at)}</p>}<div className="grid gap-2"><Link className="secondary-button" to="/forgot-password">Reset password</Link><button className="secondary-button" onClick={a.retryWorkspace} disabled={a.workspaceLoading}>Refresh membership</button><button className="secondary-button" onClick={()=>void logout()} disabled={busy}>Sign out</button></div>{error&&<p role="alert">{error}</p>}</section><LaunchMembership/></div><div className="flex flex-wrap gap-2"><Link className="secondary-button" to="/privacy">Privacy</Link><Link className="secondary-button" to="/support">Support / account deletion</Link></div></div>;
}
