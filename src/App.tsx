import { LAUNCH } from '@/constants/launch';
import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import ErrorBoundary from '@/components/features/ErrorBoundary';
import AppLayout from '@/components/layout/AppLayout';
import { AccountProvider } from '@/contexts/AccountContext';
import RouteMetadata from '@/components/layout/RouteMetadata';
const SharedAuctions=lazy(()=>import('@/pages/SharedAuctions'));
const SharedSeller=lazy(()=>import('@/pages/SharedSeller'));
const PublicCoinShop=lazy(()=>import('@/pages/PublicCoinShop'));
const SharedShop=lazy(()=>import('@/pages/SharedShop'));
const SharedCommerceAdmin=lazy(()=>import('@/pages/SharedCommerceAdmin'));
const PrecisionLabel=lazy(()=>import('@/pages/PrecisionLabel'));
const Transfer=lazy(()=>import('@/pages/Transfer'));
const Welcome=lazy(()=>import('@/pages/Welcome'));
const CoinDetail=lazy(()=>import('@/pages/CoinDetail'));
const Legal=lazy(()=>import('@/pages/Legal'));
const Support=lazy(()=>import('@/pages/Support'));
const StudioTest=lazy(()=>import('@/pages/studio/StudioTest'));
const FenceTrace=lazy(()=>import('@/pages/studio/FenceTrace'));
const PixelHooverQuad=lazy(()=>import('@/pages/studio/PixelHooverQuad'));
const FrozenHoover=lazy(()=>import('@/pages/studio/FrozenHoover'));
const Index=lazy(()=>import('@/pages/Index'));
const Overview=lazy(()=>import('@/pages/Overview'));
const BatchGallery=lazy(()=>import('@/pages/BatchGallery'));
const Identify=lazy(()=>import('@/pages/Identify'));
const Collection=lazy(()=>import('@/pages/Collection'));
const ComingSoon=lazy(()=>import('@/pages/ComingSoon'));
const Tools=lazy(()=>import('@/pages/Tools'));
const AuthCallback=lazy(()=>import('@/pages/AuthCallback'));
const Auth=lazy(()=>import('@/pages/Auth'));
const Account=lazy(()=>import('@/pages/Account'));
const LiveChecklist=lazy(()=>import('@/pages/LiveChecklist'));
const Status=lazy(()=>import('@/pages/Status'));
const NotFound=lazy(()=>import('@/pages/NotFound'));
const client=new QueryClient();
export function CollectorPortal(){return <><RouteMetadata/><AccountProvider><ErrorBoundary><Suspense fallback={<div className="flex min-h-screen items-center justify-center font-serif text-2xl text-primary">Opening NumisPath…</div>}><Routes><Route path="/studio" element={<StudioTest/>}/><Route path="/studio/fence" element={<FenceTrace/>}/><Route path="/studio/pixel-hoover" element={<PixelHooverQuad/>}/><Route path="/studio/frozen-hoover" element={<FrozenHoover/>}/><Route path="/" element={<Index/>}/><Route path="/login" element={<Auth/>}/><Route path="/register" element={<Auth/>}/><Route path="/forgot-password" element={<Auth/>}/><Route path="/reset-password" element={<Auth/>}/><Route path="/auth/callback" element={<AuthCallback/>}/><Route path="/auth/recovery" element={<Auth/>}/><Route path="/transfer" element={<Transfer/>}/><Route path="/privacy" element={<Legal/>}/><Route path="/terms" element={<Legal/>}/><Route path="/support" element={<Support/>}/><Route path="/tools" element={<Tools/>}/><Route path="/tools/:slug" element={<Tools/>}/><Route path="/about" element={<Navigate to="/" replace/>}/> <Route path="/status" element={<Status/>}/><Route path="/live" element={<LiveChecklist/>}/><Route path="/collection" element={<Navigate to="/app/collection" replace/>}/><Route path="/shop" element={<PublicCoinShop/>}/><Route path="/shop/:id" element={<PublicCoinShop/>}/><Route path="/sell-your-collection/*" element={LAUNCH.commerceEnabled?<SharedShop/>:<Navigate to="/" replace/>}/><Route path="/precision-label" element={<PrecisionLabel/>}/><Route path="/opportunities" element={LAUNCH.opportunitiesEnabled?<AppLayout/>:<Navigate to="/app" replace/>}><Route index element={<SharedAuctions key="discover"/>}/><Route path="watchlist" element={<SharedAuctions key="watchlist"/>}/><Route path="sales" element={<SharedAuctions key="sales"/>}/><Route path="admin" element={<SharedAuctions key="admin"/>}/><Route path="lot/:id" element={<SharedAuctions key="lot"/>}/></Route><Route path="/app/opportunities" element={<Navigate to="/opportunities" replace/>}/><Route path="/app" element={<AppLayout/>}><Route index element={<Overview/>}/><Route path="identify" element={<Identify/>}/><Route path="identify/batch" element={<BatchGallery/>}/><Route path="collection" element={<Collection/>}/><Route path="collection/:id" element={<CoinDetail/>}/><Route path="welcome" element={<Welcome/>}/><Route path="transfer" element={<Navigate to="/transfer" replace/>}/><Route path="settings" element={<Account/>}/><Route path="shop-management/*" element={LAUNCH.commerceEnabled?<SharedCommerceAdmin/>:<Navigate to="/app/collection" replace/>}/><Route path="sell/*" element={LAUNCH.commerceEnabled?<SharedSeller/>:<Navigate to="/app/collection" replace/>}/><Route path="orders/*" element={LAUNCH.commerceEnabled?<SharedSeller/>:<Navigate to="/app/collection" replace/>}/><Route path="reports/*" element={LAUNCH.commerceEnabled?<SharedSeller/>:<Navigate to="/app/collection" replace/>}/><Route path="tools" element={<Tools embedded/>}/><Route path="tools/:slug" element={<Tools embedded/>}/>{['intelligent','research','valuations','messages','supplies','photoqueue'].map(path=><Route key={path} path={path} element={<ComingSoon key={path}/>}/>)}</Route>{!LAUNCH.commerceEnabled&&['/seller/*','/ebay/*','/commerce/*','/orders/*','/reports/*'].map(path=><Route key={path} path={path} element={<Navigate to="/app/collection" replace/>}/>)}<Route path="*" element={<NotFound/>}/></Routes></Suspense></ErrorBoundary></AccountProvider></>}
export default function App(){return <QueryClientProvider client={client}><BrowserRouter><CollectorPortal/><Toaster theme="dark" position="bottom-right" richColors/></BrowserRouter></QueryClientProvider>}


