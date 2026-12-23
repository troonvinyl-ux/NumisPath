import type { buildCoinProfile } from '@/lib/coinProfile';
interface CoinAttributionProps {profile:ReturnType<typeof buildCoinProfile>}
export default function CoinAttribution({profile:p}:CoinAttributionProps){
 const label=p.status==='Catalogue matched'?'Catalogue match':p.status.startsWith('Collector amended')?'Edited by you':p.status.startsWith('Unattributed')?'Not yet identified':'Possible match';
 const facts=p.specs.filter(([key])=>['Country / issuer','Issue date','Composition'].includes(key)).map(([,value])=>value).slice(0,3);
 return <div className="np-attribution">
  <h2>{p.title}</h2>
  {facts.length>0&&<p className="np-coin-facts">{facts.join(' · ')}</p>}
  <span className="np-status">{label}</span>
  {label==='Possible match'&&<span className="np-attribution-note">Exact type not confirmed</span>}
  {label==='Edited by you'&&<span className="np-attribution-note">Not independently verified</span>}
 </div>;
}
