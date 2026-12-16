import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import StudioCamera from '@/components/features/StudioCamera';
import type {PhotoEvidence} from '@/lib/photography';
import '../../../src/index.css';
function Fixture(){const [open,setOpen]=useState(true),[front,setFront]=useState<PhotoEvidence>(),[back,setBack]=useState<PhotoEvidence>();return <>{open?<StudioCamera obverse={front} onCapture={(face,p)=>face==='Obverse'?setFront(p):setBack(p)} onClose={()=>setOpen(false)}/>:<><h1>Camera closed</h1>{front&&<img src={front.original} alt="Saved obverse"/>}{back&&<img src={back.original} alt="Saved reverse"/>}</>}</>;}
createRoot(document.getElementById('root')!).render(<Fixture/>);