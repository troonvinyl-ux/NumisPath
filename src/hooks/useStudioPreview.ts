import {useEffect,useRef,useState} from 'react';
export function useStudioPreview(aspect:number){
 const container=useRef<HTMLDivElement>(null),[size,setSize]=useState({width:0,height:0});
 useEffect(()=>{const el=container.current;if(!el)return;const resize=()=>{const {width:w,height:h}=el.getBoundingClientRect(),a=Number.isFinite(aspect)&&aspect>0?aspect:4/3;setSize({width:Math.min(w,h*a),height:Math.min(h,w/a)});};resize();const observer=new ResizeObserver(resize);observer.observe(el);return()=>observer.disconnect();},[aspect]);
 return {container,size};
}
