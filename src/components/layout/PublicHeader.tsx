import { LAUNCH } from '@/constants/launch';
import { Link, NavLink } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { useAccount } from '@/contexts/AccountContext';
import Brand from '@/components/layout/Brand';
const links=[['Identify a coin','/app/identify'],['My collection','/app/collection'],['Collection transfer','/transfer'],['Free tools','/tools'],['Coin Shop','/shop'],...(LAUNCH.opportunitiesEnabled?[['Auctions','/opportunities']]:[]),...(LAUNCH.commerceEnabled?[['Sell your collection','/sell-your-collection']]:[])];
export default function PublicHeader(){
 const [open,setOpen]=useState(false),a=useAccount();
 return <header className="relative z-30 border-b border-border bg-background"><a href="#main-content" className="skip-link">Skip to content</a><div className="mx-auto flex min-h-24 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-12"><Brand/><nav aria-label="Main navigation" className="hidden items-center gap-6 lg:flex">{links.map(([name,to])=><NavLink key={to} className="inline-flex min-h-12 items-center text-sm hover:text-primary" to={to}>{name}</NavLink>)}</nav><div className="hidden items-center gap-5 lg:flex">{a.session?<Link className="primary-button" to="/app">My account</Link>:<><Link className="secondary-button" to="/login">Log in</Link><Link className="primary-button" to="/register">Register free</Link></>}</div><button className="flex h-12 w-12 items-center justify-center lg:hidden" onClick={()=>setOpen(!open)} aria-expanded={open} aria-controls="public-menu" aria-label={open?'Close menu':'Open menu'}>{open?<X/>:<Menu/>}</button></div>{open&&<nav id="public-menu" aria-label="Mobile navigation" className="absolute w-full border-b border-border bg-secondary p-6 shadow-xl lg:hidden">{[...links,a.session?['My account','/app']:['Log in','/login']].map(([name,to])=><Link key={to} className="block min-h-12 py-3 hover:text-primary" to={to} onClick={()=>setOpen(false)}>{name}</Link>)}{!a.session&&<Link className="primary-button mt-3 w-full" to="/register" onClick={()=>setOpen(false)}>Start your free collection</Link>}</nav>}</header>;
}

