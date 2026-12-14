import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import ErrorBoundary from '@/components/features/ErrorBoundary';
import AppLayout from '@/components/layout/AppLayout';
import { AccountProvider } from '@/contexts/AccountContext';
const Index=lazy(()=>import('@/pages/Index'));
const Overview=lazy(()=>import('@/pages/Overview'));
const Identify=lazy(()=>import('@/pages/Identify'));
const Collection=lazy(()=>import('@/pages/Collection'));
const Workspace=lazy(()=>import('@/pages/Workspace'));
const Tools=lazy(()=>import('@/pages/Tools'));
const Auth=lazy(()=>import('@/pages/Auth'));
const Account=lazy(()=>import('@/pages/Account'));
const Status=lazy(()=>import('@/pages/Status'));
const NotFound=lazy(()=>import('@/pages/NotFound'));
const client=new QueryClient();
export default function App(){return <QueryClientProvider client={client}><BrowserRouter><AccountProvider><ErrorBoundary><Suspense fallback={<div className="flex min-h-screen items-center justify-center font-serif text-2xl text-primary">Opening NumisPath…</div>}><Routes><Route path="/" element={<Index/>}/><Route path="/login" element={<Auth/>}/><Route path="/register" element={<Auth/>}/><Route path="/tools" element={<Tools/>}/><Route path="/tools/:slug" element={<Tools/>}/><Route path="/about" element={<Status/>}/><Route path="/status" element={<Status/>}/><Route path="/collection" element={<Navigate to="/app/collection" replace/>}/><Route path="/app" element={<AppLayout/>}><Route index element={<Overview/>}/><Route path="identify" element={<Identify/>}/><Route path="collection" element={<Collection/>}/><Route path="settings" element={<Account/>}/>{['intelligent','research','valuations','sell','orders','messages','reports','supplies'].map(path=><Route key={path} path={path} element={<Workspace key={path}/>}/>)}</Route><Route path="*" element={<NotFound/>}/></Routes></Suspense></ErrorBoundary></AccountProvider><Toaster theme="dark" position="bottom-right" richColors/></BrowserRouter></QueryClientProvider>}
