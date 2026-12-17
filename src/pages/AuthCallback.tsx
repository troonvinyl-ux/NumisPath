import { useEffect,useState } from 'react';
import { Link,useNavigate,useLocation } from 'react-router-dom';
import { useAccount } from '@/contexts/AccountContext';
import { getBackend } from '@/lib/backend';
export default function AuthCallback(){
 const a=useAccount(),navigate=useNavigate(),location=useLocation(),[message,setMessage]=useState('Checking the verification link…');
 useEffect(()=>{
  if(a.loading)return;
  const params=new URLSearchParams(location.search),fragment=new URLSearchParams(location.hash.slice(1));
  if(params.has('error')||fragment.has('error')){setMessage('The verification link is invalid or expired. Request a new email or sign in.');return;}
  if(!a.session){setMessage('No verified session was restored. If you opened the link on a different browser or device, return to the original browser or sign in with your verified email.');return;}
  let active=true;
  void getBackend().auth.getUser().then(({data,error})=>{if(!active)return;if(error||!data.user?.email_confirmed_at||data.user.id!==a.session?.user.id){setMessage('We could not verify your email session. Please log in.');return;}navigate('/app/welcome',{replace:true});}).catch(()=>{if(active)setMessage('Could not complete verification. Please log in.');});
  return()=>{active=false;};
 },[a.loading,a.session?.user.id,location.search,location.hash,navigate]);
 return <main className="mx-auto max-w-lg px-6 py-20" id="main-content"><h1 className="page-title">Confirm your email</h1><p className="my-6" role="status">{a.error||message}</p><Link className="primary-button" to="/login">Continue to login</Link></main>;
}
