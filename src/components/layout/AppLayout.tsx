import { LAUNCH } from '@/constants/launch';
import { Link,NavLink,Navigate,Outlet,useLocation } from 'react-router-dom';
import { Menu,X,Home,Camera,Library,UserRound,Calculator,Compass,Search,Tag } from 'lucide-react';
import { useState,useEffect,Suspense } from 'react';
import { toast } from 'sonner';
import { useAccount } from '@/contexts/AccountContext';
import { workspaceDiagnostic } from '@/lib/collectionReadDiagnostic';
import { NAVIGATION } from '@/constants/navigation';
import './nativeCollectorShell.css';

const tabs=[{label:'Home',path:'/app',Icon:Home},{label:'Collection',path:'/app/collection',Icon:Library}];
const tabClass=({isActive}:{isActive:boolean})=>'np-tab'+(isActive?' np-tab-active':'');
function RouteLoading(){return <div className="np-route-loading" role="status"><span className="np-spinner"/>Opening…</div>;}
export default function AppLayout(){
 const [open,setOpen]=useState(false),[leaving,setLeaving]=useState(false),location=useLocation(),a=useAccount();
 const logout=async()=>{setLeaving(true);await a.signOut().catch(()=>toast.error('Could not sign out.'));setLeaving(false);};
 useEffect(()=>{const tag=document.createElement('meta');tag.name='robots';tag.content='noindex,nofollow';document.head.append(tag);return()=>tag.remove();},[]);
 useEffect(()=>setOpen(false),[location.pathname]);
 useEffect(()=>{if(!open)return;const close=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpen(false);};document.addEventListener('keydown',close);return()=>document.removeEventListener('keydown',close);},[open]);
 // Warm only the scanner route after sign-in; never fetch inventory here.
 const userId=a.session?.user.id;
 useEffect(()=>{if(!userId||a.recovery)return;const timer=window.setTimeout(()=>{void import('@/pages/Identify').catch(()=>{});},800);return()=>window.clearTimeout(timer);},[userId,a.recovery]);
 if(a.loading)return <main id="main-content" className="np-loading-screen" role="status"><Compass size={32}/><span>NumisPath</span><span className="np-spinner"/></main>;
 if(a.error)return <main id="main-content" role="alert" className="p-8"><h1 className="text-xl font-semibold">Connection unavailable</h1><Link className="secondary-button mt-3" to="/login">Log in</Link></main>;
 if(!a.session||a.recovery)return <Navigate to={a.recovery?'/reset-password':'/login'} state={{returnTo:location.pathname+location.search}} replace/>;
 const accountPage=location.pathname==='/app/settings',identifying=location.pathname==='/app/identify',homePage=location.pathname==='/app'||location.pathname==='/app/';
 const title=homePage?'Home':identifying?'Identify':location.pathname==='/app/identify/batch'?'Batch capture':location.pathname.startsWith('/app/collection/')?'Coin profile':location.pathname.startsWith('/app/tools')?'Tools':NAVIGATION.find(n=>n.path===location.pathname)?.label||'NumisPath';
 return <div className="np-app-shell">
  <a className="skip-link" href="#main-content">Skip to content</a>
  {open&&<button className="np-drawer-backdrop" aria-label="Close navigation backdrop" onClick={()=>setOpen(false)}/>}
  <aside id="app-navigation" aria-label="Collection navigation" className={'np-sidebar'+(open?' np-sidebar-open':'')}>
   <div className="np-sidebar-brand"><Link to="/app" className="np-brand" aria-label="NumisPath home"><span className="np-brand-icon"><Compass size={23} strokeWidth={1.6}/></span><span>NUMISPATH</span></Link><button className="np-icon np-close-drawer" aria-label="Close navigation" onClick={()=>setOpen(false)}><X size={22}/></button></div>
   <Link to="/app/identify" className="np-sidebar-camera"><Camera size={20}/>Identify coin</Link>
   <nav className="np-sidebar-links">{NAVIGATION.map(({label,path,icon:Icon})=><NavLink key={path} to={path} end={path==='/app'} className={({isActive})=>'np-side-link'+(isActive?' np-side-active':'')}><Icon size={19} strokeWidth={1.7}/>{label}</NavLink>)}<NavLink to="/shop" className="np-side-link">Coin shop</NavLink>{LAUNCH.commerceEnabled&&a.scope?.owner&&!a.scope.collector&&<NavLink to="/app/shop-management" className="np-side-link">Shop management</NavLink>}</nav>
   <div className="np-sidebar-footer">{a.scope?.collector&&<p className="np-capacity">{a.scope.collector.used} / {a.scope.collector.limit} coins</p>}<p className="truncate text-xs text-muted-foreground" title={a.session.user.email}>{a.session.user.email}</p><button className="secondary-button w-full" disabled={leaving} onClick={()=>void logout()}>Sign out</button><div className="flex gap-4"><Link className="inline-flex min-h-11 items-center text-xs text-muted-foreground" to="/privacy">Privacy</Link><Link className="inline-flex min-h-11 items-center text-xs text-muted-foreground" to="/support">Support</Link></div></div>
  </aside>
  <header className="np-app-header">
   <button className="np-icon np-mobile-menu" aria-label="Open navigation" aria-expanded={open} aria-controls="app-navigation" onClick={()=>setOpen(true)}><Menu size={22}/></button>
   <Link to="/app" className="np-mobile-brand" aria-label="NumisPath home"><Compass size={23}/><span>NUMISPATH</span></Link>
   <span className="np-header-title">{title}</span>
   <div className="np-header-actions"><Link className="np-icon np-desktop-camera" to="/app/identify" aria-label="Open camera"><Camera size={21}/></Link><Link className="np-icon" to="/app/collection" aria-label="Search collection"><Search size={21}/></Link><Link className="np-icon" to="/app/settings" aria-label="Account"><UserRound size={21}/></Link></div>
  </header>
  <main id="main-content" className={'np-app-main'+(identifying?' np-identify-main':'')}>
   {(homePage||accountPage||identifying||location.pathname.startsWith('/app/tools'))?<Suspense fallback={<RouteLoading/>}><Outlet key={a.session.user.id}/></Suspense>:a.workspaceLoading?<RouteLoading/>:a.workspaceError||!a.scope?<section className="panel p-5" role="alert"><h1 className="text-xl font-semibold">Collection unavailable</h1><p className="my-3">{workspaceDiagnostic(a.workspaceError,!!a.session.user.email_confirmed_at)}</p><div className="flex gap-2"><button className="primary-button" onClick={a.retryWorkspace}>Retry</button><Link className="secondary-button" to="/app/settings">Account</Link></div></section>:<Suspense fallback={<RouteLoading/>}><Outlet key={a.session.user.id}/></Suspense>}
  </main>
  {!identifying&&<nav aria-label="Quick navigation" className="np-tab-bar">
   {tabs.map(({label,path,Icon})=><NavLink key={path} to={path} end={path==='/app'} className={tabClass}><Icon size={21}/><span>{label}</span></NavLink>)}
   <Link className="np-tab np-camera-tab" to="/app/identify" aria-label="Identify coin"><span className="np-camera-button"><Camera size={25}/></span><span>Identify</span></Link>
   <NavLink to="/app/listings" className={tabClass}><Tag size={21}/><span>Listings</span></NavLink>
   <button className={'np-tab'+(open?' np-tab-active':'')} aria-controls="app-navigation" aria-expanded={open} onClick={()=>setOpen(true)}><Menu size={21}/><span>More</span></button>
  </nav>}
 </div>;
}
