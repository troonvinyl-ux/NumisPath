import {useCallback,useEffect,useRef,useState} from 'react';
import {NavLink,Link,useLocation,useParams} from 'react-router-dom';
import {LAUNCH} from '@/constants/launch';
import {useAccount} from '@/contexts/AccountContext';
import {useQuery} from '@tanstack/react-query';
import {sharedAuctionRequest,auctionCapability,latestAuctionJob,publicHttps,auctionMoney as money,type AuctionData} from '@/lib/sharedAuction';
import {reportedAuctionJob} from '@/shared/auctionPipeline';
const message=(e:unknown)=>e instanceof Error?e.message:String(e);
const list=(x:unknown):AuctionData[]=>Array.isArray(x)?x:[];
const tabKey=(path:string)=>path;
function Lot({lot,detail=false,valuation:returned}:{lot:AuctionData;detail?:boolean;valuation?:AuctionData}){
 const o=lot.observation??{},v=returned??lot.valuation??{},url=publicHttps(lot.canonical_url??o.url),conservative=list(v.scenarios).find(s=>s.name==='conservative');
 return <article className="panel p-4 space-y-3"><div className="flex flex-wrap gap-4">{(o.photos??[]).slice(0,detail?12:1).map((photo:unknown,i:number)=>{const src=publicHttps(photo);return src?<img key={i} src={src} alt="Original auction catalogue photograph" loading="lazy" className="h-36 max-w-full rounded object-contain"/>:null;})}<div className="flex-1 min-w-48"><h2 className="font-semibold text-xl">{o.title??'Auction catalogue lot'}</h2><p className="text-sm">{o.auctionHouse??''} {o.lotNumber?'· Lot '+o.lotNumber:''} · {o.auctionAt?new Date(o.auctionAt).toLocaleString():o.auctionDateDay??'Date unavailable'}</p><p>Estimate: {money(o.estimateLow)} – {money(o.estimateHigh)} · Bid: {money(o.currentBid)}</p><p className="text-sm">{o.description??'Description unavailable'}</p></div></div>
 <div className="grid grid-cols-2 gap-2 text-sm"><div>Supported resale subtotal<br/><strong>{money(conservative?.grossRevenue)}</strong></div><div>Maximum hammer<br/><strong>{money(v.maximumHammer)}</strong></div><div>Net profit<br/><strong>{money(conservative?.profit)}</strong></div><div>ROI<br/><strong>{typeof conservative?.roi==='number'?Math.round(conservative.roi*100)+'%':'Unavailable'}</strong></div></div>
 {!v.ready&&<p className="text-sm text-muted-foreground">Incomplete achieved-sales or cost evidence. Catalogue estimates are not resale values.</p>}
 {Array.isArray(o.interestingCoins)&&o.interestingCoins.length>0&&<ul className="list-disc pl-5 text-sm">{o.interestingCoins.map((coin:string,i:number)=><li key={i}>{coin}</li>)}</ul>}
 <p className="text-xs text-muted-foreground">Catalogue/search claims are not coin authentication. {lot.lastVerifiedAt??lot.observed_at??''}</p><div className="flex flex-wrap gap-2">{!detail&&<Link className="secondary-button" to={'/opportunities/lot/'+lot.id}>View evidence</Link>}{url&&<a className="secondary-button" href={url} target="_blank" rel="noreferrer">Original auction lot</a>}</div></article>;
}
export default function SharedAuctions(){
 const {scope,workspaceLoading,workspaceError}=useAccount(),location=useLocation(),{id}=useParams();
 if(workspaceLoading)return <p role="status">Verifying existing SWISH account…</p>;
 if(!scope)return <div className="panel p-5"><h1>Coin opportunities</h1><p>{workspaceError||'Sign in to review shared SWISH auction opportunities.'}</p></div>;
 return <AuctionWorkspace key={scope.userId+':'+scope.tenantId+':'+tabKey(location.pathname)} scope={scope} tab={location.pathname.split('/')[2]??''} id={id}/>;
}
function AuctionWorkspace({scope,tab,id}:{scope:NonNullable<ReturnType<typeof useAccount>['scope']>;tab:string;id?:string}){
 const [health,setHealth]=useState<AuctionData>({}),[feed,setFeed]=useState<AuctionData|null>(null),[job,setJob]=useState<AuctionData|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[url,setUrl]=useState(''),[detail,setDetail]=useState<AuctionData|null>(null),[hammer,setHammer]=useState(''),[prefs,setPrefs]=useState(''),[sales,setSales]=useState<AuctionData|null>(null);
 const active=useRef(true),running=useRef(false),jobRef=useRef<AuctionData|null>(null);
 const call=useCallback((route:string,body:AuctionData={})=>sharedAuctionRequest(scope,route,body),[scope]);
 const load=useCallback(async()=>{
  const h=await call('auction_status');if(!active.current)return;setHealth(h);const recent=latestAuctionJob(h);if(recent){const next=jobRef.current?.id===recent.id?{...jobRef.current,...recent,result:recent.result??jobRef.current.result}:recent;jobRef.current=next;setJob(next);}
  const f=await call('auction_search',{saved:tab==='watchlist'});if(active.current)setFeed(f);
 },[call,tab]);
 const execute=useCallback(async(fn:()=>Promise<void>)=>{if(running.current)return;running.current=true;setBusy(true);setError('');try{await fn();}catch(e){if(active.current)setError(message(e));}finally{running.current=false;if(active.current)setBusy(false);}},[]);
 useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
 useEffect(()=>{void execute(async()=>{await load();if(id){const d=await call('auction_lot',{lotId:id});if(active.current)setDetail(d);}if(LAUNCH.opportunityResearchEnabled&&tab==='sales'){const d=await call('auction_sales_analytics');if(active.current)setSales(d);}if(LAUNCH.opportunityResearchEnabled&&tab==='admin'){const d=await call('auction_preferences');if(active.current)setPrefs(JSON.stringify(d.settings??d,null,2));}});},[load,call,tab,id,execute]);
 const poll=useCallback(async()=>{
  if(!LAUNCH.opportunityResearchEnabled||document.hidden||running.current)return;
  const current=jobRef.current;
  if(current?.id&&['processing','queued'].includes(current.status)){
   await execute(async()=>{const r=await call('auction_jobs',{jobId:current.id}),next=reportedAuctionJob(list(r.jobs).find(j=>j.id===current.id));if(!next)throw new Error('Retained research job readback is unavailable.');jobRef.current=next;if(active.current)setJob(next);if(['failed','completed'].includes(next.status))await load();});
  }else if(health.researchRunning===true)await execute(load);
 },[call,health.researchRunning,execute,load]);
 useEffect(()=>{const timer=window.setInterval(()=>void poll(),15000);const visible=()=>{if(!document.hidden)void poll();};document.addEventListener('visibilitychange',visible);return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',visible);};},[poll]);
 const refresh=(link?:string)=>void execute(async()=>{
  if(!LAUNCH.opportunityResearchEnabled)throw new Error('New research is paused. Existing shared auction opportunities remain available to review.');
  const h=await call('auction_status');if(active.current)setHealth(h);
  const blocker=auctionCapability(h);if(blocker)throw new Error(blocker);
  if(link&&!publicHttps(link))throw new Error('Enter a public HTTPS auction lot URL.');
  const r=await call('auction_discovery_tick',{startJob:true,force:true,analyse:false,requestKey:'numispath-web-'+crypto.randomUUID(),...(link?{url:link}:{})});
  const j=reportedAuctionJob(r.job);if(!j?.id)throw new Error('SWISH returned no durable research job.');
  jobRef.current=j;if(active.current)setJob(j);
  if(r.backgroundAvailable!==true)throw new Error('The research job is retained but the shared background worker is unavailable.');
  if(j.status==='queued')await call('auction_process',{jobId:j.id});
  if(['failed','completed'].includes(j.status))await load();
 });
 const resume=()=>void execute(async()=>{if(!LAUNCH.opportunityResearchEnabled)throw new Error('New research is paused.');const current=jobRef.current;if(!current||current.status!=='queued')return;const h=await call('auction_status');const blocker=auctionCapability(h);if(blocker)throw new Error(blocker);await call('auction_process',{jobId:current.id});await load();});
 const blocker=auctionCapability(health),working=job&&['queued','processing'].includes(job.status);
 return <div className="space-y-4"><header><h1 className="text-3xl font-semibold">Coin opportunities</h1><p>Shared SWISH auction research · existing administrator access</p></header><nav className="flex flex-wrap gap-4">{[['Discover','/opportunities'],['Watchlist','/opportunities/watchlist'],['Sales evidence','/opportunities/sales'],['Engine status','/opportunities/admin']].map(([label,path])=><NavLink end key={path} to={path} className={({isActive})=>isActive?'text-primary underline':'text-muted-foreground'}>{label}</NavLink>)}</nav>
 {LAUNCH.opportunityResearchEnabled?null:<p className="panel p-3 text-sm text-muted-foreground" role="status">Read-only review: this uses existing shared SWISH research only. Refresh, URL research, bidding, purchases and private administration remain disabled; no research credits are spent by opening this page.</p>}
 {error&&<p role="alert" className="panel p-3">{error}</p>}
 {LAUNCH.opportunityResearchEnabled&&tab===''&&<section className="panel p-4 space-y-3"><button className="primary-button" disabled={busy||!!blocker||!!working} onClick={()=>refresh()}>Refresh shared auction research</button><form className="flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();refresh(url.trim());}}><input className="field flex-1" type="url" placeholder="Public auction lot URL" required value={url} onChange={e=>setUrl(e.target.value)}/><button className="secondary-button" disabled={busy||!!blocker||!!working}>Research link</button></form><p className="text-sm">Refresh uses the existing OnSpace AI budget and may incur search charges. No automatic paid retry or bidding.</p></section>}
 {Object.keys(health).length>0&&<section className="panel p-4 space-y-1 text-sm"><p>Last successful research: {health.lastSuccessfulResearch??'Not verified'}</p><p>Search citations: {health.nativeSearchVerified===true?'Returned previously':'Not verified'}</p>{blocker&&<p role="status">{blocker}</p>}{job&&<><p>Job {job.id} · {job.status} · {job.stage??'Stage unavailable'}</p><p>{job.result?.message??job.result?.error??job.error_code??''}</p>{job.persistedStatus&&<p>Stored status: {job.persistedStatus}. Shared worker recovery required.</p>}{job.status==='queued'&&!blocker&&<button className="secondary-button" disabled={busy} onClick={resume}>Start retained job</button>}<p>New lots: {job.result?.newLots??'Not reported'} · Qualifying: {job.result?.qualifyingLots??'Not reported'}</p></>}{health.lastError&&<p role="alert">{health.lastError.code}: {health.lastError.message}</p>}{health.researchDiagnostics&&<p>Provider: {health.researchDiagnostics.elapsedMs??'Unknown'} ms · HTTP {health.researchDiagnostics.httpStatus??'Unknown'}</p>}</section>}
 {feed?.salesAvailable===false&&<p role="status">Private achieved-sales evidence is unavailable. Retained catalogue leads remain visible.</p>}
 {busy&&<p role="status">Reading SWISH…</p>}
 {id&&detail&&<><Lot lot={detail.lot} detail valuation={detail.valuation}/>{LAUNCH.opportunityResearchEnabled&&<section className="panel p-4 space-y-3"><h2>Private shortlist</h2><button className="secondary-button" disabled={busy} onClick={()=>void execute(async()=>{await call('auction_save',{lotId:id,revision:detail.review?.revision??0,saved:!detail.review?.saved,dismissed:false});setDetail(await call('auction_lot',{lotId:id}));})}>{detail.review?.saved?'Remove from watchlist':'Save to watchlist'}</button><form className="flex gap-2" onSubmit={e=>{e.preventDefault();void execute(async()=>setDetail(await call('auction_value',{lotId:id,hammer:Number(hammer)})));}}><input className="field" required type="number" min="0" step=".01" value={hammer} onChange={e=>setHammer(e.target.value)} placeholder="Planning hammer price"/><button className="secondary-button" disabled={busy}>Calculate on SWISH</button></form><h2>Returned scenarios</h2>{list(detail.valuation?.scenarios).map((s,i)=><p key={i}>{s.name}: subtotal {money(s.grossRevenue)} · costs {money(s.totalAcquisitionCost)} · profit {money(s.profit)}</p>)}<h2>Matched achieved-sales evidence</h2>{list(detail.valuation?.coinValues).map((c,i)=><p key={i}>{c.identity?.title??'Coin type'} · {money(c.expected)} · {c.matches?.length??0} eligible matches</p>)}<p>Break-even hammer: {money(detail.valuation?.breakEvenHammer)}</p></section>}</>}
 {LAUNCH.opportunityResearchEnabled&&tab==='sales'&&sales&&<section className="panel p-4 space-y-3"><h2>Private completed-sales evidence</h2><p>{sales.basis}</p><p>Reports: {list(sales.reports).length} · Canonical paid lines: {sales.canonicalPaidLines??'Unknown'}</p>{list(sales.reports).map((r,i)=><div key={i}>{r.from} – {r.to}<pre className="whitespace-pre-wrap text-xs">{JSON.stringify(r.totals,null,2)}</pre></div>)}{list(sales.comparables).slice(0,100).map((r,i)=><p key={i} className="text-sm">{r.title??r.identity?.title??'Comparable'} · {money(r.price??r.amount)}</p>)}</section>}
 {LAUNCH.opportunityResearchEnabled&&tab==='admin'&&<section className="panel p-4 space-y-3"><h2>Existing private fee and target settings</h2><textarea className="field min-h-48 font-mono text-xs" value={prefs} onChange={e=>setPrefs(e.target.value)}/><button className="secondary-button" disabled={busy||!prefs} onClick={()=>void execute(async()=>{const value=JSON.parse(prefs);await call('auction_save_preferences',{settings:value});setPrefs(JSON.stringify((await call('auction_preferences')).settings??value,null,2));})}>Save settings to SWISH</button><p className="text-xs">Server validation controls fees and private sales access. No local valuation formula.</p></section>}
 {['','watchlist'].includes(tab)&&feed&&<>{list(feed.opportunities).map(lot=><Lot key={lot.id} lot={lot}/>)}{!list(feed.opportunities).length&&<p>{job?.status==='failed'||health.lastError?'Research did not complete; this is not a verified empty search.':'No retained qualifying lots were returned.'}</p>}</>}
 </div>;
}
