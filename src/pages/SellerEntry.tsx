import {useEffect} from 'react';
import {Link} from 'react-router-dom';
import {useAccount} from '@/contexts/AccountContext';
import {sellerAllowed} from '@/lib/sharedSeller';
import {sellerHref} from '@/lib/sellerNavigation';
export default function SellerEntry({path='/listings'}:{path?:string}){const a=useAccount(),allowed=!!a.scope&&sellerAllowed(a.scope);useEffect(()=>{if(allowed)window.location.replace(sellerHref(path));},[allowed,path]);return allowed?<p role="status">Opening NumisPath listings…</p>:<section className="panel p-5 space-y-3"><h1 className="text-2xl font-semibold">Selling access</h1><p>Your collection remains available. Connect an account with existing SWISH coin selling access to manage eBay listings.</p><Link className="secondary-button" to="/app/settings">Account</Link><Link className="secondary-button" to="/app/collection">Collection</Link></section>;}
