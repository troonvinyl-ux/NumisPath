import { useEffect, useRef } from 'react';
import { useAuth } from '@swish/contexts/AuthContext';
import { useCurrentTenantId } from '@swish/hooks/useCurrentTenantId';
import { getSupabaseClient } from '@swish/lib/supabase';
import { getActiveNicheId } from '@swish/lib/niche';
import type { CaptureScope } from '@swish/types/capture';
export function useMusicScope(sessionId:string):CaptureScope|null {
 const {user}=useAuth(),{tenantId}=useCurrentTenantId(),client=getSupabaseClient(),key=`${user?.id}:${tenantId}:${sessionId}`,current=useRef(key),mounted=useRef(true);current.current=key;
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 return client&&user&&tenantId?{client,userId:user.id,tenantId,nicheId:'tunes_flip',sessionId,isCurrent:()=>mounted.current&&current.current===key&&getActiveNicheId()==='tunes_flip'}:null;
}
