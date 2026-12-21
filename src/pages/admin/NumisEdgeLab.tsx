import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {useAccount} from '@/contexts/AccountContext';
import {assertLabOwner} from '@/lib/learningLab/swishDatasetService';
import {LearningWorkspace} from './LearningWorkspace';
import './numisedge-lab.css';

export default function NumisEdgeLab(){
 const {session,loading,error,recovery}=useAccount();
 const id=session?.user.id;
 const [gate,setGate]=useState<{id?:string;status:'waiting'|'allowed'|'denied';message?:string}>({status:'waiting'});
 useEffect(()=>{let active=true;
  if(!id||recovery){setGate({status:'waiting'});return;}
  setGate({id,status:'waiting'});
  void assertLabOwner(id).then(()=>{if(active)setGate({id,status:'allowed'})},e=>{if(active)setGate({id,status:'denied',message:e.message})});
  return()=>{active=false};
 },[id,recovery]);
 if(loading||recovery||!id||gate.id!==id||gate.status!=='allowed'){
  return <main className="nel nel-gate"><section className="nel-panel"><h1>NumisEdge Learning Lab</h1>{loading||id&&gate.status==='waiting'?<p role="status">Verifying SWISH owner permissions…</p>:<><p role="alert">{error||gate.message||'Sign in with your existing SWISH owner account.'}</p><Link className="nel-button" to="/login">Sign in</Link><Link to="/">Return to NumisPath</Link></>}</section></main>;
 }
 return <LearningWorkspace key={id} operatorId={id}/>;
}
