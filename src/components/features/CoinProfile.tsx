import {type ReactNode} from 'react';
import {buildCoinProfile,type Corrections} from '@/lib/coinProfile';
import {resultText,type ResultRecord} from '@/lib/coinResultPresentation';
import './coin-result.css';
type Props={candidate:ResultRecord;raw?:ResultRecord;valuation?:ResultRecord;weight?:string;diameter?:string;corrections?:Corrections;photos:ReactNode;marketAction?:ReactNode;marketMessage?:ReactNode;children?:ReactNode};
function Section({title,children,open=true}:{title:string;children:ReactNode;open?:boolean}){return <details className="np-result-detail np-profile-section" open={open}><summary>{title}</summary><div className="np-detail-content">{children}</div></details>}
function Rows({rows}:{rows:string[][]}){return <dl className="np-profile-rows">{rows.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
export default function CoinProfile({candidate,raw,valuation,weight,diameter,corrections,photos,marketAction,marketMessage,children}:Props){
 const p=buildCoinProfile(candidate,raw,valuation,weight,diameter,corrections),m=p.market;
 const format=(amount:number|undefined)=>amount!==undefined&&m.display?m.format(amount):'';
 const manual=p.manual!==undefined&&/^[A-Z]{3}$/.test(p.manualCurrency)?p.manualCurrency+' '+p.manual.toFixed(2):'';
 const marketRows=[['Quick-sale planning (lower estimate)',format(m.low)],['Typical collector estimate',format(m.mid)],['Retail planning (upper estimate)',format(m.high)],['Estimated grade',p.condition],['Valuation date',p.valuationDate&&!Number.isNaN(Date.parse(p.valuationDate))?new Date(p.valuationDate).toLocaleDateString('en-GB'):'']].filter(row=>row[1]);
 const research=p.research,stats=research.stats as {recentSales?:unknown[]}|undefined;
 const comps=Array.isArray(stats?.recentSales)?stats.recentSales.slice(0,8).filter((x):x is ResultRecord=>!!x&&typeof x==='object'&&!Array.isArray(x)):null;
 return <div className="np-profile">
  {photos}
  <div className="np-attribution"><h2>{p.title}</h2><span className="np-status">{p.status}</span>{p.confidence!==undefined&&<p className="np-muted mt-2">Original identification confidence: {Math.round(p.confidence*100)}%</p>}{p.confidenceReason&&<p className="np-muted">{p.confidenceReason}</p>}</div>
  <section className="np-value"><div className="np-eyebrow-row"><span>Market valuation</span>{marketAction}</div><div className="np-price">{manual||m.display||'Not available'}</div>{manual&&<p>Collector estimate · not verified market evidence</p>}{m.display&&<p>{m.evidence}</p>}{m.display&&p.corrections.currency&&<p>Currency supplied by collector · no conversion applied</p>}{!manual&&!m.display&&m.mid!==undefined&&!/^[A-Z]{3}$/.test(m.currency)&&<p>Estimate needs a currency. Confirm its recorded currency or request new market research.</p>}{marketMessage}
  {marketRows.length>0&&<Rows rows={marketRows}/>} {m.display&&Object.keys(p.corrections).length>0&&<p>Market estimate relates to the original research; review after corrections.</p>}
  {m.warnings.map(w=><p key={w}>{w}</p>)}
  {comps&&comps.length>0&&<details><summary className="cursor-pointer mt-3">Supporting market research</summary>{comps.map((c,i)=>{const price=typeof c.price==='number'&&typeof c.currency==='string'&&/^[A-Z]{3}$/.test(c.currency)?c.currency+' '+c.price.toFixed(2):'';const link=typeof c.url==='string'&&c.url.startsWith('https://')?c.url:'';return <p key={i}>{link?<a href={link} target="_blank" rel="noopener noreferrer">{resultText(c.title)}</a>:resultText(c.title)} · {resultText(c.sellSummary,c.listingType)||'Evidence type unconfirmed'} {price}</p>})}</details>}
  </section>
  <Section title="Coin specifications">{p.specs.length?<Rows rows={p.specs}/>:<p>Specifications not established.</p>}</Section>
  <Section title="Obverse analysis"><p>{p.obverse.description||'Obverse description not established.'}</p><Rows rows={p.obverse.details}/></Section>
  <Section title="Reverse analysis"><p>{p.reverse.description||'Reverse description not established.'}</p><Rows rows={p.reverse.details}/>{p.legend&&<p><strong>Visible legend (side not specified):</strong> {p.legend}</p>}</Section>
  <Section title="Historical context"><p>{p.history||'Historical context not yet established.'}</p></Section>
  <Section title="Catalogue references">{p.refs.length?<><p>{p.refs.join(' · ')}</p>{p.refLink&&<a href={p.refLink} target="_blank" rel="noopener noreferrer">View matched catalogue record</a>}</>:<p>No independently matched catalogue reference available.</p>}{p.referenceLead&&<p>Unverified research lead: {p.referenceLead}</p>}{p.collectorReference&&<p>Collector supplied: {p.collectorReference} (unverified)</p>}</Section>
  {(p.alternatives.length>0||p.warnings.length>0||p.evidence.length>0||p.why)&&<Section title="Attribution evidence & alternatives">{p.why&&<p>{p.why}</p>}{p.evidence.map(e=><p key={e}>Evidence: {e}</p>)}{p.alternatives.map(e=><p key={e}>Possible candidate: {e}</p>)}{p.warnings.map(e=><p key={e} className="np-caution">{e}</p>)}</Section>}
  {children}
 </div>
}
