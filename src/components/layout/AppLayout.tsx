import { Link,NavLink,Navigate,Outlet,useLocation,useNavigate } from 'react-router-dom';
import { Search,Menu,X,Home,Camera,Library,UserRound } from 'lucide-react';
import { useState,useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { useAccount } from '@/contexts/AccountContext';
import Brand from '@/components/layout/Brand';
import { NAVIGATION } from '@/constants/navigation';
const searchSchema=z.object({q:z.string().max(300,'Search must be under 300 characters.')});
export default function AppLayout(){
 const [open,setOpen]=useState(false),[leaving,setLeaving]=useState(false),location=useLocation(),navigate=useNavigate(),a=useAccount(),search=useForm<{q:string}>({resolver:zodResolver(searchSchema),defaultValues:{q:''}});
 const logout=async()=>{setLeaving(true);await a.signOut().catch(()=>toast.error('Could not sign out.'));setLeaving(false);};
 useEffect(()=>{const tag=document.createElement('meta');tag.name='robots';tag.content='noindex,nofollow';document.head.append(tag);return()=>tag.remove();},[]);
 useEffect(()=>setOpen(false),[location.pathname]);
 useEffect(()=>{if(!open)return;const close=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpen(false);};document.addEventListener('keydown',close);return()=>document.removeEventListener('keydown',close);},[open]);
 if(a.loading)return <main id="main-content" role="status" className="p-8">Loading…</main>;
 if(a.error)return <main id="main-content" role="alert" className="p-8"><h1 className="text-xl font-semibold">Connection unavailable</h1><Link className="secondary-button mt-3" to="/login">Log in</Link></main>;
 if(!a.session||a.recovery)return <Navigate to={a.recovery?'/reset-password':'/login'} state={{returnTo:location.pathname+location.search}} replace/>;
 const accountPage=location.pathname==='/app/settings',identifying=location.pathname==='/app/identify',collectionPage=location.pathname==='/app/collection';
 return <div className="min-h-screen lg:pl-60">
  <a className="skip-link" href="#main-content">Skip to content</a>
  {open&&<button className="fixed inset-0 z-40 bg-background/80 lg:hidden" aria-label="Close navigation backdrop" onClick={()=>setOpen(false)}/>}
  <aside id="app-navigation" aria-label="Collection navigation" className={`${open?'flex':'hidden'} fixed inset-y-0 left-0 z-50 w-60 flex-col overflow-y-auto border-r border-border bg-background p-4 lg:flex`}>
   <Brand compact/><button className="absolute right-2 top-16 flex h-11 w-11 items-center justify-center lg:hidden" aria-label="Close navigation" onClick={()=>setOpen(false)}><X/></button>
   <nav className="mt-7 space-y-1">{NAVIGATION.map(({label,path,icon:Icon})=><NavLink key={path} to={path} end={path==='/app'} className={({isActive})=>`flex min-h-11 items-center gap-3 rounded px-3 py-2 text-sm ${isActive?'bg-primary/10 text-primary':'text-muted-foreground hover:bg-muted hover:text-foreground'}`}><Icon size={20} strokeWidth={1.5}/>{label}</NavLink>)}</nav>
   <div className="mt-auto space-y-2 border-t border-border pt-4">{a.scope?.collector&&<p className="text-sm text-primary">{a.scope.collector.used} / {a.scope.collector.limit} coins</p>}<p className="truncate text-xs text-muted-foreground" title={a.session.user.email}>{a.session.user.email}</p><button className="secondary-button w-full" disabled={leaving} onClick={()=>void logout()}>Sign out</button><div className="flex gap-4"><Link className="inline-flex min-h-11 items-center text-xs text-muted-foreground" to="/privacy">Privacy</Link><Link className="inline-flex min-h-11 items-center text-xs text-muted-foreground" to="/support">Support</Link></div></div>
  </aside>
  <header className="flex min-h-[56px] items-center justify-between gap-2 border-b border-border px-3 sm:px-5">
   <button className="flex h-11 w-11 shrink-0 items-center justify-center lg:hidden" aria-label="Open navigation" aria-expanded={open} aria-controls="app-navigation" onClick={()=>setOpen(true)}><Menu size={22}/></button>
   {collectionPage||identifying?<Link to="/app" className="mr-auto font-semibold tracking-tight text-primary">NumisPath</Link>:<form className="flex min-w-0 max-w-lg flex-1 items-center gap-1" onSubmit={search.handleSubmit(v=>navigate('/app/collection'+(v.q?'?q='+encodeURIComponent(v.q):'')),errors=>toast.error(errors.q?.message||'Check your search.'))}><label className="flex min-w-0 flex-1 items-center gap-2"><Search size={19} className="shrink-0 text-muted-foreground"/><span className="sr-only">Search your collection</span><input className="min-h-11 min-w-0 w-full rounded bg-transparent px-1 text-sm" placeholder="Search coins" {...search.register('q')}/></label><button className="hidden min-h-11 px-2 text-sm text-primary sm:inline-flex" type="submit">Search</button></form>}
   <Link className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-border text-primary" to="/app/settings" aria-label="Account" title="Account"><UserRound size={20}/></Link>
  </header>
  <main id="main-content" className={`mx-auto max-w-[1180px] px-3 pt-4 sm:px-6 lg:p-8 ${identifying?'pb-3':'pb-24 lg:pb-8'}`}>
   {(accountPage||identifying)?<Outlet key={a.session.user.id}/>:a.workspaceLoading?<p className="p-4 text-sm" role="status">Loading collection…</p>:a.workspaceError||!a.scope?<section className="panel p-5" role="alert"><h1 className="text-xl font-semibold">Collection unavailable</h1><p className="my-3">Check your email verification or retry.</p><div className="flex gap-2"><button className="primary-button" onClick={a.retryWorkspace}>Retry</button><Link className="secondary-button" to="/app/settings">Account</Link></div></section>:<Outlet key={a.session.user.id}/>}
  </main>
  {!identifying&&<nav aria-label="Quick navigation" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 items-center gap-2 border-t border-border bg-background px-3 pt-2 pb-[max(8px,env(safe-area-inset-bottom))] lg:hidden">
   <NavLink to="/app" end className={({isActive})=>`flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-md text-xs ${isActive?'text-primary':'text-muted-foreground'}`}><Home size={20}/>Home</NavLink>
   <Link className="flex min-h-[46px] items-center justify-center gap-2 rounded-md bg-primary px-2 text-sm font-semibold text-primary-foreground" to="/app/identify"><Camera size={21}/>Identify</Link>
   <NavLink to="/app/collection" className={({isActive})=>`flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-md text-xs ${isActive?'text-primary':'text-muted-foreground'}`}><Library size={20}/>Collection</NavLink>
  </nav>}
 </div>;
}
