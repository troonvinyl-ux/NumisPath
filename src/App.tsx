import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import ErrorBoundary from '@/components/features/ErrorBoundary';
import AppLayout from '@/components/layout/AppLayout';
import { SharedAuthProvider } from '@/contexts/SharedAuthContext';
const Index=lazy(()=>import('@/pages/Index'));
const Overview=lazy(()=>import('@/pages/Overview'));
const Identify=lazy(()=>import('@/pages/Identify'));
const Collection=lazy(()=>import('@/pages/Collection'));
const Workspace=lazy(()=>import('@/pages/Workspace'));
const Tools=lazy(()=>import('@/pages/Tools'));
const Auth=lazy(()=>import('@/pages/Auth'));
const Status=lazy(()=>import('@/pages/Status'));
const NotFound=lazy(()=>import('@/pages/NotFound'));
const client=new QueryClient();
export default function App(){return <QueryClientProvider client={client}><SharedAuthProvider><BrowserRouter><ErrorBoundary><Suspense fallback={<div className="flex min-h-screen items-center justify-center font-serif text-2xl text-primary">Opening NumisPath…</div>}><Routes><Route path="/" element={<Index/>}/><Route path="/login" element={<Auth/>}/><Route path="/register" element={<Auth/>}/><Route path="/forgot-password" element={<Auth/>}/><Route path="/reset-password" element={<Auth/>}/><Route path="/tools" element={<Tools/>}/><Route path="/tools/:slug" element={<Tools/>}/><Route path="/about" element={<Status/>}/><Route path="/status" element={<Status/>}/><Route path="/app" element={<AppLayout/>}><Route index element={<Overview/>}/><Route path="identify" element={<Identify/>}/><Route path="collection" element={<Collection/>}/>{['intelligent','research','valuations','sell','orders','messages','reports','supplies','settings'].map(path=><Route key={path} path={path} element={<Workspace key={path}/>}/>)}</Route><Route path="*" element={<NotFound/>}/></Routes></Suspense></ErrorBoundary><Toaster theme="dark" position="bottom-right" richColors/></BrowserRouter></SharedAuthProvider></QueryClientProvider>}