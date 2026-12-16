import {useState} from 'react';
import {createRoot} from 'react-dom/client';
import NumisSharedScan from '@/components/features/NumisSharedScan';
import CoinResult from '@/components/features/CoinResult';
import {useCoinStudio} from '@/hooks/useCoinStudio';
import type {PhotoEvidence} from '@/lib/photography';
import '../../../src/index.css';
function Fixture(){
 const [open,setOpen]=useState(true),[front,setFront]=useState<PhotoEvidence>(),[back,setBack]=useState<PhotoEvidence>();
 const a=useCoinStudio(front?.original),b=useCoinStudio(back?.original);
 const prepared=[a.result?.status==='ready'?a.result.url:undefined,b.result?.status==='ready'?b.result.url:undefined];
 return open?<NumisSharedScan front={front} back={back} initialFace="Obverse" prepared={prepared} processing={a.busy||b.busy} onClose={()=>setOpen(false)} onDone={()=>setOpen(false)} onCapture={(face,p)=>face==='Obverse'?setFront(p):setBack(p)}/>:<CoinResult photos={[{label:'Obverse',src:front?.original,prepared:prepared[0]},{label:'Reverse',src:back?.original,prepared:prepared[1]}]} candidates={[]} selected={0} onSelect={()=>{}} studioBusy={a.busy||b.busy} onBack={()=>setOpen(true)} onSave={()=>{}} collectionHref="/"/>;
}
createRoot(document.getElementById('root')!).render(<Fixture/>);
