import React,{Suspense,lazy,useEffect} from 'react';
import {createRoot} from 'react-dom/client';
import {HashRouter,Routes,Route,Navigate,NavLink} from 'react-router-dom';
import {QueryClient,QueryClientProvider,useQuery} from '@tanstack/react-query';
import {Toaster} from 'sonner';
import {AccountProvider,useAccount} from '@/contexts/AccountContext';
import {verifyScope} from '@/lib/sharedCoins';
import {sellerAllowed} from '@/lib/sharedSeller';
import ErrorBoundary from '@/components/features/ErrorBoundary';
import SharedSellCoin from '@/pages/SharedSellCoin';
import '@swish/index.css';
import '@/components/layout/numispathSeller.css';
import {ListingStudioProvider} from '@swish/contexts/ListingStudioContext';
import {RapidCoinProvider} from '@swish/contexts/RapidCoinContext';
const ListingStudio=lazy(()=>import('@swish/pages/ListingStudio'));
const StudioReview=lazy(()=>import('@swish/pages/StudioReview'));
const RapidCoinListing=lazy(()=>import('@swish/pages/RapidCoinListing'));
const Inventory=lazy(()=>import('@swish/pages/Inventory'));
const InventoryItem=lazy(()=>import('@swish/pages/InventoryItem'));
const Listings=lazy(()=>import('@swish/pages/Listings'));
const ListingDetails=lazy(()=>import('@swish/pages/ListingDetails'));
const ListingEditor=lazy(()=>import('@swish/pages/ListingEditor'));
const EbayHub=lazy(()=>import('@swish/pages/EbayHub'));
const EbayAccount=lazy(()=>import('@swish/pages/EbayAccount'));
const EbayListings=lazy(()=>import('@swish/pages/EbayListings'));
const EbayOrders=lazy(()=>import('@swish/pages/EbayOrders'));
const EbayMessages=lazy(()=>import('@swish/pages/EbayMessages'));
const EbayOffers=lazy(()=>import('@swish/pages/EbayOffers'));
const EbayReturns=lazy(()=>import('@swish/pages/EbayReturns'));
const EbayCases=lazy(()=>import('@swish/pages/EbayCases'));
const EbayFinances=lazy(()=>import('@swish/pages/EbayFinances'));
const EbayImport=lazy(()=>import('@swish/pages/EbayImport'));
const EbayLogs=lazy(()=>import('@swish/pages/EbayLogs'));
const Orders=lazy(()=>import('@swish/pages/Orders'));
const Dispatch=lazy(()=>import('@swish/pages/Dispatch'));
const Insights=lazy(()=>import('@swish/pages/Insights'));
const client=new QueryClient({defaultOptions:{queries:{retry:false,staleTime:30000,refetchOnWindowFocus:false},mutations:{retry:0}}});
function ReturnToScan(){return <section className="swish-card p-5"><h1 className="page-title">Identify a coin</h1><p className="mb-4">Use NumisPath's full-screen shared scanner, including the optional precision label.</p><a href="/app/identify" className="btn-primary">Open scanner</a></section>;}
function SellerPortal(){
 const a=useAccount(),scope=a.scope;
 useEffect(()=>{if(!a.loading&&!a.workspaceLoading&&(!a.session||a.recovery))window.location.replace(a.recovery?'/reset-password':'/login?next=%2Fapp%2Flistings');},[a.loading,a.workspaceLoading,a.session,a.recovery]);
 const check=useQuery({queryKey:['seller-scope',scope?.userId,scope?.tenantId],enabled:!!scope&&!a.recovery&&sellerAllowed(scope),queryFn:async()=>{await verifyScope(scope!);return true;},staleTime:0,retry:false});
 if(a.loading||a.workspaceLoading)return <main className="p-6" role="status">Verifying your SWISH coin account…</main>;
 if(!a.session||a.recovery)return <main className="p-6"><h1 className="page-title">Sign in to NumisPath</h1><a className="btn-primary" href={a.recovery?'/reset-password':'/login?next=%2Fapp%2Flistings'}>Continue</a></main>;
 if(!scope||!sellerAllowed(scope)||check.error)return <main className="p-6 space-y-4"><h1 className="page-title">Selling access</h1><p role="alert">{a.workspaceError||check.error?.message||'Your existing SWISH selling entitlement is required.'}</p><a className="btn-secondary" href="/app/settings">Manage account</a><a className="btn-secondary" href="/app/collection">Collection</a>{check.error&&<button className="btn-secondary" onClick={()=>{a.retryWorkspace();void check.refetch()}}>Retry scope</button>}</main>;
 if(!check.data)return <main className="p-6" role="status">Checking existing module permissions…</main>;
 return <ListingStudioProvider key={scope.userId+':'+scope.tenantId}><RapidCoinProvider><main className="mx-auto max-w-6xl p-4 md:p-6 space-y-5">
 <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4"><a className="text-xl font-bold text-primary" href="/app">NUMISPATH</a><span className="text-sm text-muted-foreground">Powered by SWISH</span><a className="btn-secondary" href="/app/collection">Collection</a></header>
 <nav aria-label="Seller workspace" className="flex flex-wrap gap-2">{[['/listings','Listings'],['/studio/coins','Scan & build'],['/rapid/coins','Rapid listing'],['/ebay','Seller hub'],['/orders','Orders'],['/dispatch','Dispatch'],['/insights','Performance']].map(([path,label])=><NavLink end={path==='/ebay'} className={({isActive})=>isActive?'btn-primary':'btn-secondary'} to={path} key={path}>{label}</NavLink>)}<a className="btn-secondary" href="/shop">Coin Shop</a></nav>
 <Suspense fallback={<p role="status">Opening shared SWISH workspace…</p>}><Routes>
 <Route path="/" element={<Navigate to="/listings" replace/>}/><Route path="/sell/:id" element={<SharedSellCoin key="sell"/>}/>
 <Route path="/inventory" element={<Inventory/>}/><Route path="/inventory/new" element={<ReturnToScan/>}/><Route path="/inventory/:id" element={<InventoryItem/>}/>
 <Route path="/studio" element={<Navigate to="/studio/coins" replace/>}/><Route path="/studio/coins" element={<ListingStudio/>}/><Route path="/quick-list/coins" element={<StudioReview/>}/><Route path="/rapid/coins" element={<RapidCoinListing/>}/><Route path="/workspace/coins" element={<Navigate to="/listings" replace/>}/><Route path="/niches" element={<Navigate to="/listings" replace/>}/>
 <Route path="/listings" element={<Listings/>}/><Route path="/listings/new" element={<Navigate to="/inventory" replace/>}/><Route path="/listings/:id" element={<ListingDetails/>}/><Route path="/listings/:id/edit" element={<ListingEditor/>}/>
 <Route path="/orders" element={<Orders/>}/><Route path="/dispatch" element={<Dispatch/>}/><Route path="/insights" element={<Insights/>}/>
 <Route path="/ebay" element={<EbayHub/>}/><Route path="/ebay/account" element={<EbayAccount/>}/><Route path="/ebay/listings" element={<EbayListings/>}/><Route path="/ebay/orders" element={<EbayOrders/>}/><Route path="/ebay/messages" element={<EbayMessages/>}/><Route path="/ebay/offers" element={<EbayOffers/>}/><Route path="/ebay/returns" element={<EbayReturns/>}/><Route path="/ebay/cases" element={<EbayCases/>}/><Route path="/ebay/finances" element={<EbayFinances/>}/><Route path="/ebay/import" element={<EbayImport/>}/><Route path="/ebay/logs" element={<EbayLogs/>}/>
 <Route path="*" element={<Navigate to="/listings" replace/>}/>
 </Routes></Suspense></main></RapidCoinProvider></ListingStudioProvider>;
}
createRoot(document.getElementById('root')!).render(<React.StrictMode><QueryClientProvider client={client}><AccountProvider><ErrorBoundary><HashRouter><SellerPortal/></HashRouter></ErrorBoundary><Toaster position="bottom-right"/></AccountProvider></QueryClientProvider></React.StrictMode>);
