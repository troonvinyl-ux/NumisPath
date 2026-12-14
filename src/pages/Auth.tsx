import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import Brand from '@/components/layout/Brand';
import { useSharedAuth } from '@/contexts/SharedAuthContext';
export default function Auth(){
 const path=useLocation().pathname, registering=path==='/register', reset=path==='/forgot-password'||path==='/reset-password';
 const navigate=useNavigate(),auth=useSharedAuth();
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[name,setName]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const submit=async(event:FormEvent)=>{event.preventDefault();setBusy(true);setError('');setNotice('');
   try{
     if(reset){await auth.resetPassword(email);setNotice('If this account exists, password recovery instructions have been sent.');}
     else if(registering){const confirm=await auth.signUp(email,password,name);if(confirm)setNotice('Check your email to confirm your existing SWISH-backed account.');else navigate('/app',{replace:true});}
     else {await auth.signIn(email,password);navigate('/app',{replace:true});}
   }catch(cause){setError(cause instanceof Error?cause.message:'Account action could not be completed.');}finally{setBusy(false);}
 };
 return <main className="grid min-h-screen items-center lg:grid-cols-2"><section className="hidden h-full flex-col justify-between border-r border-border bg-secondary p-16 lg:flex"><Brand/><div><p className="eyebrow">Discover. Collect. Understand. Sell.</p><h2 className="mt-5 font-serif text-6xl leading-tight">Every collection<br/>has a beginning.</h2><p className="mt-6 max-w-sm leading-8 text-muted-foreground">One existing SWISH account connects your coins across NumisPath and SWISH.</p></div><p className="text-xs text-muted-foreground">Powered by SWISH Intelligence</p></section>
 <section className="mx-auto w-full max-w-lg px-8 py-16"><Link to="/" className="mb-12 flex min-h-12 items-center gap-2 text-sm text-muted-foreground"><ArrowLeft size={16}/>Back to NumisPath</Link><p className="eyebrow">Your private coin archive</p><h1 className="mt-4 font-serif text-5xl">{reset?'Recover your account.':registering?'Begin your journey.':'Welcome back.'}</h1>
 <div className="panel mt-8 p-6"><ShieldCheck size={28} strokeWidth={1.3} className="text-primary"/><h2 className="mt-5 font-serif text-2xl">Shared SWISH account</h2>{!auth.connected?<p role="alert" className="mt-3 text-sm leading-7 text-muted-foreground">Existing OnSpace connection not configured. Authorise the shared project and set its public anonymous key; no replacement backend will be created.</p>:
 <form onSubmit={e=>void submit(e)} className="mt-5 space-y-4">{registering&&<label className="block text-sm">Full name<input required maxLength={120} autoComplete="name" value={name} onChange={e=>setName(e.target.value)} className="mt-2 w-full rounded-md border border-border bg-background p-3"/></label>}
 <label className="block text-sm">Email<input type="email" required autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} className="mt-2 w-full rounded-md border border-border bg-background p-3"/></label>
 {!reset&&<label className="block text-sm">Password<input type="password" minLength={6} required autoComplete={registering?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)} className="mt-2 w-full rounded-md border border-border bg-background p-3"/></label>}
 {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}{notice&&<p role="status" className="text-sm text-primary">{notice}</p>}
 <button disabled={busy} className="primary-button w-full justify-center">{busy?'Checking account…':reset?'Send recovery email':registering?'Create SWISH-backed account':'Log in'}</button></form>}</div>
 <div className="mt-5 flex flex-wrap gap-5 text-sm text-primary"><Link to={registering?'/login':'/register'}>{registering?'Already have an account? Log in':'New account'}</Link><Link to="/forgot-password">Forgot password?</Link><Link to="/status">Connection status</Link></div></section></main>;
}
