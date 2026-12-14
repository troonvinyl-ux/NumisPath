import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
import type { User } from '@supabase/supabase-js';
import { getSharedClient, requireSharedClient } from '@/lib/sharedSwish';
type AuthState = { user: User | null; loading: boolean; error: string | null; connected: boolean;
 signIn: (email: string, password: string) => Promise<void>;
 signUp: (email: string, password: string, fullName: string) => Promise<boolean>;
 signOut: () => Promise<void>; resetPassword: (email: string) => Promise<void> };
const AuthContext = createContext<AuthState | null>(null);
export function SharedAuthProvider({ children }: { children: ReactNode }) {
 const [user,setUser]=useState<User|null>(null), [loading,setLoading]=useState(true), [error,setError]=useState<string|null>(null);
 const connected=Boolean(getSharedClient());
 useEffect(()=>{
   const client=getSharedClient();
   if(!client){setLoading(false);return;}
   let live=true,revision=0;
   const apply=(next: User|null)=>{if(live){setUser(next);setLoading(false);}};
   const {data:{subscription}}=client.auth.onAuthStateChange((_event,session)=>{revision++;apply(session?.user??null);});
   const readRevision=revision;
   void client.auth.getSession().then(({data,error})=>{if(!live||readRevision!==revision)return;if(error)setError(error.message);apply(data.session?.user??null);})
    .catch(e=>{if(live){setError(e instanceof Error?e.message:'Authentication could not be checked.');setLoading(false);}});
   return()=>{live=false;subscription.unsubscribe();};
 },[]);
 const signIn=useCallback(async(email:string,password:string)=>{
   setError(null);const {error}=await requireSharedClient().auth.signInWithPassword({email:email.trim(),password});if(error)throw new Error(error.message);
 },[]);
 const signUp=useCallback(async(email:string,password:string,fullName:string)=>{
   setError(null);const {data,error}=await requireSharedClient().auth.signUp({email:email.trim().toLowerCase(),password,
     options:{data:{full_name:fullName.trim(),preferred_niche:'coins',onboarding_status:'started',signup_source:'numispath_web'}}});
   if(error)throw new Error(error.message);
   return !data.session;
 },[]);
 const signOut=useCallback(async()=>{
   const {error}=await requireSharedClient().auth.signOut();if(error)throw new Error(error.message);
   setUser(null);
 },[]);
 const resetPassword=useCallback(async(email:string)=>{
   const origin=window.location.origin;
   const {error}=await requireSharedClient().auth.resetPasswordForEmail(email.trim(),{redirectTo:origin+'/reset-password'});
   if(error)throw new Error(error.message);
 },[]);
 return <AuthContext.Provider value={{user,loading,error,connected,signIn,signUp,signOut,resetPassword}}>{children}</AuthContext.Provider>;
}
export function useSharedAuth():AuthState { const value=useContext(AuthContext);if(!value)throw new Error('SharedAuthProvider missing');return value; }
