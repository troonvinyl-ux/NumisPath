import { useEffect,useRef } from 'react';
export function useStudioDialog(onClose:()=>void,busy:boolean){
 const dialog=useRef<HTMLDivElement>(null),latest=useRef({onClose,busy});latest.current={onClose,busy};
 useEffect(()=>{
  const previous=document.activeElement as HTMLElement|null,y=window.scrollY,body=document.body,root=document.documentElement;
  const saved={position:body.style.position,top:body.style.top,width:body.style.width,overflow:body.style.overflow,rootOverflow:root.style.overflow};
  body.style.position='fixed';body.style.top=`-${y}px`;body.style.width='100%';body.style.overflow='hidden';root.style.overflow='hidden';dialog.current?.focus();
  const keys=(e:KeyboardEvent)=>{
   if(e.key==='Escape'&&!latest.current.busy){e.preventDefault();latest.current.onClose();}
   if(e.key!=='Tab')return;
   const nodes=dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled):not([hidden]),a[href]');if(!nodes?.length)return;
   const first=nodes[0],last=nodes[nodes.length-1];
   if(e.shiftKey&&(document.activeElement===first||document.activeElement===dialog.current)){e.preventDefault();last.focus();}
   else if(!e.shiftKey&&(document.activeElement===last||document.activeElement===dialog.current)){e.preventDefault();first.focus();}
  };
  document.addEventListener('keydown',keys);
  return()=>{document.removeEventListener('keydown',keys);Object.assign(body.style,{position:saved.position,top:saved.top,width:saved.width,overflow:saved.overflow});root.style.overflow=saved.rootOverflow;previous?.focus({preventScroll:true});window.scrollTo(0,y);};
 },[]);
 return dialog;
}
