import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { Scope } from '@/lib/sharedCoins';
interface Position { visible:number; scroll:number; mainScroll:number }
const DEFAULT_POSITION:Position={visible:40,scroll:0,mainScroll:0};
/** Ephemeral, account-scoped navigation state; cleared with the auth query cache. */
export function useCollectionPosition(userId:string|undefined,tenantId:string|undefined,search:string,ready:boolean){
 const qc=useQueryClient(),key=useMemo(()=>['collection-position',userId,tenantId,search],[userId,tenantId,search]);
 const [visible,setVisible]=useState(()=>qc.getQueryData<Position>(key)?.visible||40);
 const visibleRef=useRef(visible),position=useRef<Position>(DEFAULT_POSITION);
 visibleRef.current=visible;
 useLayoutEffect(()=>{const saved=qc.getQueryData<Position>(key)||DEFAULT_POSITION;position.current=saved;setVisible(saved.visible);},[qc,key]);
 useLayoutEffect(()=>{
  if(!ready)return;
  const saved=position.current;
  const frame=requestAnimationFrame(()=>{window.scrollTo(0,saved.scroll);const main=document.getElementById('main-content');if(main)main.scrollTop=saved.mainScroll;});
  return()=>cancelAnimationFrame(frame);
 },[ready,key]);
 useEffect(()=>{
  if(!ready)return;
  const remember=()=>{position.current={visible:visibleRef.current,scroll:window.scrollY,mainScroll:document.getElementById('main-content')?.scrollTop||0};};
  const current=()=>{const scope=qc.getQueryData<Scope>(['account-coin-workspace',userId]);return scope?.userId===userId&&scope?.tenantId===tenantId;};
  const save=()=>{remember();if(current())qc.setQueryData(key,{...position.current,visible:visibleRef.current});};
  window.addEventListener('scroll',remember,true);window.addEventListener('pagehide',save);document.addEventListener('visibilitychange',save);
  return()=>{window.removeEventListener('scroll',remember,true);window.removeEventListener('pagehide',save);document.removeEventListener('visibilitychange',save);if(current())qc.setQueryData(key,{...position.current,visible:visibleRef.current});};
 },[qc,key,ready,userId,tenantId]);
 return {visible,setVisible};
}
