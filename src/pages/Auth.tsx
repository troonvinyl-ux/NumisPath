import { useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import Brand from '@/components/layout/Brand';
import Footer from '@/components/layout/Footer';
import AuthFields, { type AuthValues } from '@/components/forms/AuthFields';
import { useAccount } from '@/contexts/AccountContext';
import { getBackend } from '@/lib/backend';
import { safeReturnTo } from '@/lib/authNavigation';
import { LAUNCH } from '@/constants/launch';
export default function Auth(){
 const location=useLocation(),navigate=useNavigate(),[params]=useSearchParams(),a=useAccount();
 const registering=location.pathname==='/register',forgot=location.pathname==='/forgot-password',reset=(location.pathname==='/reset-password'||location.pathname==='/auth/recovery')||a.recovery;
 const returnTo=safeReturnTo(params.get('next')||(location.state as {returnTo?:string}|null)?.returnTo);
 const [message,setMessage]=useState(''),[failure,setFailure]=useState(false),[resending,setResending]=useState(false),[pendingEmail,setPendingEmail]=useState(''),[code,setCode]=useState(''),[verifying,setVerifying]=useState(false),[recoveryEmail,setRecoveryEmail]=useState(''),[recoveryCode,setRecoveryCode]=useState('');
 const schema=useMemo(()=>z.object({name:registering?z.string().trim().min(1,'Enter your name.'):z.string(),email:reset?z.string():z.string().trim().email('Enter a valid email.'),password:forgot?z.string():z.string().min(registering||reset?8:1,registering||reset?'Use at least 8 characters.':'Enter your password.'),consent:registering?z.boolean().refine(Boolean,'Accept the terms to continue.'):z.boolean()}),[registering,reset,forgot]);
 const form=useForm<AuthValues>({resolver:zodResolver(schema),defaultValues:{name:'',email:'',password:'',consent:false}}),busy=form.formState.isSubmitting;
 const feedback=(text:string,error=false)=>{setMessage(text);setFailure(error);if(error)toast.error(text);else toast.success(text);};
 const submit=form.handleSubmit(async values=>{
  setMessage('');const sb=getBackend();
  if(reset){if(!a.session||!a.recovery){feedback('Open the password recovery link from your email before resetting your password.',true);return;}const r=await sb.auth.updateUser({password:values.password});if(r.error){feedback(r.error.message,true);return;}a.finishRecovery();form.reset();feedback('Password updated. You can now open your collection.');return;}
  if(forgot){const r=await sb.auth.resetPasswordForEmail(values.email,{redirectTo:window.location.origin+'/auth/recovery'});feedback(r.error?r.error.message:'If this email has an account, recovery instructions will arrive shortly.',!!r.error);return;}
  if(registering){
   const r=await sb.auth.signUp({email:values.email,password:values.password,options:{emailRedirectTo:window.location.origin+'/auth/callback',data:{full_name:values.name,registration_source:'numispath',application:'NumisPath'}}});
   if(r.error){feedback(r.error.message,true);return;}
   if(r.data.session){await sb.auth.signOut({scope:'local'});feedback('Email confirmation is not configured correctly. Registration cannot continue; please contact support.',true);return;}
   setPendingEmail(values.email.trim());setCode('');form.setValue('password','');
   feedback('If this email can be registered, check your inbox and spam folder for the verification email. Existing SWISH users can log in or recover their password.');
   return;
  }
  const r=await sb.auth.signInWithPassword({email:values.email,password:values.password});if(r.error)feedback(r.error.message,true);else{feedback('Signed in.');navigate(returnTo,{replace:true});}
 });
 const resend=async()=>{const email=form.getValues('email').trim();if(!z.string().email().safeParse(email).success){feedback('Enter your email above first.',true);return;}setResending(true);const r=await getBackend().auth.resend({type:'signup',email,options:{emailRedirectTo:window.location.origin+'/auth/callback'}}).catch(()=>({error:{message:'Verification email could not be sent. Check your connection.'}}));setResending(false);feedback(r.error?r.error.message:'Verification email requested. Check your inbox and spam folder.',!!r.error);};
 const verifyCode=async()=>{
  if(!pendingEmail||!/^\d{4}$/.test(code))return;
  setVerifying(true);setMessage('');
  try{
   const result=await getBackend().auth.verifyOtp({email:pendingEmail,token:code,type:'signup'});
   if(result.error)throw result.error;
   const identity=await getBackend().auth.getUser();
   if(identity.error||!identity.data.user?.email_confirmed_at||!result.data.session)throw new Error('Email verification was not confirmed. Please log in or request a fresh code.');
   navigate(returnTo,{replace:true});
  }catch(e){feedback(e instanceof Error?e.message:String(e),true);}finally{setVerifying(false);}
 };
 const verifyRecoveryCode=async()=>{
  if(!z.string().email().safeParse(recoveryEmail.trim()).success||!/^\d{4}$/.test(recoveryCode))return;
  setVerifying(true);
  try{const r=await getBackend().auth.verifyOtp({email:recoveryEmail.trim(),token:recoveryCode,type:'recovery'});if(r.error||!r.data.session)throw new Error(r.error?.message||'No verified recovery session was returned.');a.beginRecovery();feedback('Recovery verified. Choose a new password.');}catch(e){feedback(e instanceof Error?e.message:String(e),true);}finally{setVerifying(false);}
 };
 const title=reset?'Reset your password':forgot?'Recover your account':registering?'Start your free collection':'Welcome back';
 return <><main id="main-content" className="mx-auto grid min-h-[80dvh] max-w-[1344px] items-center gap-12 px-6 py-12 lg:grid-cols-2 lg:px-12"><section className="hidden lg:block"><Brand/><p className="eyebrow mt-16">Your coin collecting companion</p><h2 className="mt-4 font-serif text-6xl">Your collection.<br/>Beautifully organised.</h2><p className="mt-6 max-w-lg leading-7 text-muted-foreground">One account and one permanent record for every coin. Existing SWISH users can use their current credentials.</p></section><section className="mx-auto w-full max-w-lg"><Link className="inline-flex min-h-11 items-center text-primary" to="/">Back to NumisPath</Link><h1 className="mt-4 font-serif text-4xl">{title}</h1>{registering&&<p className="my-5 rounded border border-border p-4 leading-7" role="status">Create a free NumisPath collector account for up to {LAUNCH.freeCapacity} coins. No payment or eBay account is required. Verify your email to open your private collection. Identification and valuation have free usage limits. Your coin records are private; shared photo copies have public image URLs, so avoid personal details in photographs.</p>}{a.loading?<p className="py-8" role="status">Restoring your account…</p>:a.session&&!reset&&!forgot?<div className="panel mt-6 space-y-4 p-6"><p>Signed in as {a.session.user.email}</p><Link className="primary-button" to={returnTo}>Continue to NumisPath</Link><button className="secondary-button" onClick={()=>void a.signOut().catch(e=>feedback(e.message,true))}>Sign out</button></div>:pendingEmail&&registering?<section className="panel mt-6 space-y-5 p-6"><h2 className="font-serif text-2xl">Verify your email</h2><p>Check {pendingEmail} for the verification link or four-digit PIN.</p><label className="block">Email verification PIN<input className="field" value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,'').slice(0,4))} inputMode="numeric" autoComplete="one-time-code" maxLength={4}/></label><button className="primary-button w-full" disabled={verifying||code.length!==4} onClick={()=>void verifyCode()}>{verifying?'Verifying…':'Verify email'}</button><button className="secondary-button w-full" disabled={resending||verifying} onClick={()=>void resend()}>{resending?'Sending…':'Resend verification email'}</button><button className="secondary-button w-full" onClick={()=>{setPendingEmail('');setMessage('');}}>Use a different email</button><Link className="block text-primary" to="/login">Already verified? Log in</Link></section>:<form className="panel mt-6 space-y-5 p-6" onSubmit={e=>{void submit(e).catch(()=>feedback('Account request failed. Check your connection and retry.',true));}}><AuthFields form={form} registering={registering} reset={reset} forgot={forgot}/>{reset&&(!a.session||!a.recovery)&&<p role="status">Open the recovery link from your email. If it has expired, request a new one.</p>}<button className="primary-button w-full" disabled={busy||!!a.error||(reset&&(!a.session||!a.recovery))}>{busy?'Please wait…':reset?'Update password':forgot?'Send recovery email':registering?'Create free account':'Log in'}</button>{reset&&!a.recovery&&<section className="space-y-3 border-t border-border pt-3"><p>Alternatively, enter the recovery PIN from your email.</p><label className="block">Recovery email<input type="email" autoComplete="email" className="field" value={recoveryEmail} onChange={e=>setRecoveryEmail(e.target.value)}/></label><label className="block">Recovery PIN<input className="field" inputMode="numeric" autoComplete="one-time-code" maxLength={4} value={recoveryCode} onChange={e=>setRecoveryCode(e.target.value.replace(/\D/g,'').slice(0,4))}/></label><button type="button" className="secondary-button w-full" disabled={verifying||recoveryCode.length!==4||!recoveryEmail} onClick={()=>void verifyRecoveryCode()}>Verify recovery PIN</button><Link className="block text-primary" to="/forgot-password">Request a new recovery email</Link></section>}{!forgot&&!reset&&!registering&&<Link className="inline-flex min-h-11 items-center text-primary" to="/forgot-password">Forgotten password?</Link>}{!forgot&&!reset&&!registering&&<button type="button" className="secondary-button w-full" disabled={resending||busy} onClick={()=>void resend()}>{resending?'Sending…':'Resend verification email'}</button>}</form>}{(message||a.error)&&<p className="mt-5 rounded border border-border p-4" role={failure||a.error?'alert':'status'}>{failure||a.error?'Unable to complete: ':''}{message||a.error}</p>}{reset&&a.session&&!a.recovery&&message==='Password updated. You can now open your collection.'&&<Link className="primary-button mt-5" to="/app">Continue to NumisPath</Link>}<nav className="mt-5 flex flex-wrap gap-x-5 gap-y-2">{registering?<><Link className="inline-flex min-h-11 items-center text-primary" to="/login">Already have an account? Log in</Link><Link className="inline-flex min-h-11 items-center text-primary" to="/transfer">Preview a collection transfer</Link></>:<Link className="inline-flex min-h-11 items-center text-primary" to="/register">New to NumisPath? Register</Link>}<Link className="inline-flex min-h-11 items-center text-muted-foreground" to="/privacy">Privacy</Link><Link className="inline-flex min-h-11 items-center text-muted-foreground" to="/terms">Terms</Link></nav></section></main><Footer/></>;
}

