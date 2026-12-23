import type { buildCoinProfile } from '@/lib/coinProfile';
import CoinDisclosure from '@/components/features/CoinDisclosure';
import CoinProfileRows from '@/components/features/CoinProfileRows';
interface CoinProfileDetailsProps {profile:ReturnType<typeof buildCoinProfile>}
export default function CoinProfileDetails({profile:p}:CoinProfileDetailsProps){
 const reasoning=!!(p.confidence!==undefined||p.confidenceReason||p.why||p.evidence.length||p.alternatives.length||p.warnings.length);
 return <div className="np-profile-details">
  {p.specs.length>0&&<CoinDisclosure title="Coin details"><CoinProfileRows rows={p.specs}/></CoinDisclosure>}
  {(p.obverse.description||p.obverse.details.length>0)&&<CoinDisclosure title="Front of the coin (obverse)">{p.obverse.description&&<p>{p.obverse.description}</p>}<CoinProfileRows rows={p.obverse.details}/></CoinDisclosure>}
  {(p.reverse.description||p.reverse.details.length>0||p.legend)&&<CoinDisclosure title="Back of the coin (reverse)">{p.reverse.description&&<p>{p.reverse.description}</p>}<CoinProfileRows rows={p.reverse.details}/>{p.legend&&<p><strong>Visible writing (side unconfirmed):</strong> {p.legend}</p>}</CoinDisclosure>}
  {p.history&&<CoinDisclosure title="History"><p>{p.history}</p></CoinDisclosure>}
  <CoinDisclosure title="Catalogue references">{p.refs.length?<><p>{p.refs.join(' · ')}</p>{p.refLink&&<a href={p.refLink} target="_blank" rel="noopener noreferrer">View matched catalogue record</a>}</>:<p>No confirmed catalogue match yet.</p>}{p.referenceLead&&<p>Unverified research lead: {p.referenceLead}</p>}{p.collectorReference&&<p>Your reference: {p.collectorReference} (unverified)</p>}</CoinDisclosure>
  {reasoning&&<CoinDisclosure title="Why this match?">
   <p>{p.status} · identification is not physical authentication.</p>
   {p.confidence!==undefined&&<p>Service confidence: {Math.round(p.confidence*100)}% · not a guarantee of accuracy.</p>}
   {p.confidenceReason&&<p>{p.confidenceReason}</p>}{p.why&&<p>{p.why}</p>}
   {p.evidence.map(e=><p key={e}>{e}</p>)}
   {p.alternatives.length>0&&<><h3>Other possibilities</h3>{p.alternatives.map(e=><p key={e}>{e}</p>)}</>}
   {p.warnings.length>0&&<><h3>Still to confirm</h3>{p.warnings.map(e=><p key={e} className="np-caution">{e}</p>)}</>}
  </CoinDisclosure>}
 </div>;
}
