import { useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { Link } from 'react-router-dom';
import { loadLabSource } from '@/lib/numisedgeInput';
import type { LabSource } from '@/types/numisedgeLab';
import { SYNTHETIC_FIXTURES } from '@/lib/numisedge/fixtures/synthetic';
import { samples } from './samples';
import { DEFAULT_TRACE_OPTIONS, FENCE_TRACE_VERSION, FenceFollower, knownBoundary, measureTrace } from './fence-engine';
import type { TracePoint, TraceOptions, TraceState } from './fence-engine';
import './fence-trace.css';

const INITIAL='synthetic:circle';
const photos=samples.filter(([id])=>/^\d{2}$/.test(id));
const distance=(a:TracePoint,b:TracePoint)=>Math.hypot(a.x-b.x,a.y-b.y);
const pointText=(p:TracePoint|undefined)=>p?`${p.x.toFixed(1)}, ${p.y.toFixed(1)}`:'Not set';
export default function FenceTrace(){
 const [selected,setSelected]=useState(INITIAL),[source,setSource]=useState<LabSource>(),[loading,setLoading]=useState(false),[error,setError]=useState('');
 const [guide,setGuide]=useState<TracePoint[]>([]),[trace,setTrace]=useState<TraceState>(),[running,setRunning]=useState(false);
 const [settings,setSettings]=useState<TraceOptions>({...DEFAULT_TRACE_OPTIONS}),[speed,setSpeed]=useState(42),[showCandidates,setShowCandidates]=useState(true),[showKnown,setShowKnown]=useState(false);
 const sourceRef=useRef<LabSource>(),request=useRef<AbortController>(),follower=useRef<FenceFollower>();
 const frameRef=useRef<HTMLDivElement>(null);
 const resetTrace=()=>{setRunning(false);follower.current=undefined;setTrace(undefined);setError('');};
 const clearGuide=()=>{resetTrace();setGuide([]);};
 async function load(id:string,file?:File){
  request.current?.abort();const controller=new AbortController();request.current=controller;
  clearGuide();setShowKnown(false);setSelected(id);setLoading(true);setSource(undefined);
  if(sourceRef.current){URL.revokeObjectURL(sourceRef.current.originalUrl);sourceRef.current=undefined;}
  try{
   // Only decode the photograph and reuse the fixed test fixtures. Neither
   // NumisEdge's worker nor any previous algorithm is invoked here.
   const result=await loadLabSource(id,file,640,controller.signal);
   if(controller.signal.aborted||request.current!==controller){URL.revokeObjectURL(result.originalUrl);return;}
   sourceRef.current=result;setSource(result);
  }catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:String(e));}
  finally{if(request.current===controller){setLoading(false);request.current=undefined;}}
 }
 useEffect(()=>{
  const previous=document.title;document.title='NumisPath · Fence Trace';const robots=document.createElement('meta');robots.name='robots';robots.content='noindex,nofollow';document.head.appendChild(robots);
  void load(INITIAL);
  return()=>{request.current?.abort();if(sourceRef.current)URL.revokeObjectURL(sourceRef.current.originalUrl);document.title=previous;robots.remove();};
 },[]);
 useEffect(()=>{
  if(!running)return;
  let raf=0,last=0;
  function tick(now:number){
   if(!last)last=now;
   const n=Math.min(8,Math.floor((now-last)*speed/1000));if(n>0){
    last+=n*1000/speed;const current=follower.current;
    if(!current){setRunning(false);return;}
    let next=current.snapshot();
    for(let i=0;i<n&&next.status==='following';i++)next=current.advance();
    setTrace(next);
    if(next.status!=='following'){setRunning(false);return;}
   }
   raf=requestAnimationFrame(tick);
  }
  raf=requestAnimationFrame(tick);return()=>cancelAnimationFrame(raf);
 },[running,speed]);
 const raster=source?.processing,w=raster?.width??320,h=raster?.height??320;
 const expected=useMemo(()=>source?.truth&&source.truthVerified&&source.image.width===w&&source.image.height===h?knownBoundary(source.truth,w,h):[],[source,w,h]);
 const metrics=useMemo(()=>!running&&trace&&expected.length?measureTrace(trace.nodes,expected):null,[running,trace,expected]);
 function tap(e:PointerEvent<HTMLDivElement>){
  if(!raster||running||!frameRef.current)return;
  const rect=frameRef.current.getBoundingClientRect(),p={x:Math.max(0,Math.min(w-1,(e.clientX-rect.left)*w/rect.width)),y:Math.max(0,Math.min(h-1,(e.clientY-rect.top)*h/rect.height))};
  resetTrace();setGuide(current=>current.length===1?[current[0],p]:[p]);
 }
 function initialize(){
  if(!raster||guide.length!==2)return null;
  try{const instance=new FenceFollower(raster,guide[0],guide[1],settings);follower.current=instance;setTrace(instance.snapshot());setError('');return instance;}
  catch(e){setError(e instanceof Error?e.message:String(e));return null;}
 }
 function play(){
  if(running){setRunning(false);return;}
  const instance=follower.current??initialize();if(instance?.snapshot().status==='following')setRunning(true);
 }
 function step(){
  setRunning(false);const instance=follower.current??initialize();if(instance)setTrace(instance.advance());
 }
 function exportTrace(){if(!trace||!source)return;const payload={version:FENCE_TRACE_VERSION,source:source.name,dimensions:{width:w,height:h},settings,guide,trace,syntheticMetrics:metrics};const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='numispath-fence-trace.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);}
 function patch(key:keyof TraceOptions,value:number){if(!Number.isFinite(value))return;resetTrace();setSettings(s=>({...s,[key]:value}));}
 const head=trace?.nodes[trace.nodes.length-1],complete=trace&&trace.status!=='following',failed=complete&&trace.status!=='returned';
 const greenPath=trace?.nodes.slice(1).map((node,i)=>!node.bridged?`M ${trace.nodes[i].x} ${trace.nodes[i].y} L ${node.x} ${node.y}`:'').join(' ')??'';
 const amberPath=trace?.nodes.slice(1).map((node,i)=>node.bridged?`M ${trace.nodes[i].x} ${trace.nodes[i].y} L ${node.x} ${node.y}`:'').join(' ')??'';
 const expectedPath=showKnown?expected.map(p=>`M ${p.x} ${p.y} l .25 0`).join(' '):'';
 const ready=guide.length===2&&distance(guide[0],guide[1])>=4;
 return <main className="ft-page">
  <header className="ft-top"><span className="ft-brand">NUMISPATH / FENCE TRACE {FENCE_TRACE_VERSION}</span><Link to="/studio">Back to NumisEdge</Link></header>
  <h1>Follow the rim.</h1><p className="ft-intro">One starting point, one direction, one continuous line. Watch the tracer make each decision on the original photograph. It cannot crop, fill, redraw or remove a background.</p>
  <section className="ft-picker" aria-label="Photograph selection">
   <div className="ft-field"><label htmlFor="ft-sample">Test photograph</label><select id="ft-sample" value={selected} disabled={loading} onChange={e=>void load(e.target.value)}>
    <optgroup label="Exact shape controls">{SYNTHETIC_FIXTURES.map(f=><option key={f.id} value={'synthetic:'+f.id}>{f.label}</option>)}</optgroup>
    <optgroup label="Real coin photographs">{photos.map(([id,label])=><option key={id} value={id}>{label}</option>)}</optgroup>
    {selected==='upload'&&<option value="upload">Private uploaded photograph</option>}
   </select></div>
   <div className="ft-field"><label htmlFor="ft-upload">Upload a coin photograph (browser only)</label><input id="ft-upload" type="file" accept="image/jpeg,image/png,image/webp" disabled={loading} onChange={e=>{const f=e.target.files?.[0];if(f)void load('upload',f);e.target.value='';}}/></div>
  </section>
  <div className="ft-grid">
   <section className="ft-stage" aria-label="Live rim tracing photograph">
    <div className="ft-stage-header"><strong>{source?.name??'Original photograph'}</strong><span>{source?`${source.image.width} × ${source.image.height} original · ${w} × ${h} tracing`:'Loading photograph'}</span></div>
    {source?<div ref={frameRef} id="ft-photograph" className="ft-frame" style={{aspectRatio:`${w} / ${h}`}} onPointerDown={tap}>
     <img src={source.originalUrl} alt="Original photograph — tap first on the rim, then slightly further along it" draggable={false}/>
     <svg viewBox={`0 0 ${w} ${h}`} aria-label="Trace path overlay" preserveAspectRatio="none">
      {showKnown&&<path d={expectedPath} stroke="#ffda7d" strokeWidth="1.1" strokeLinecap="round" fill="none"/>}
      {guide.length===2&&<line x1={guide[0].x} y1={guide[0].y} x2={guide[1].x} y2={guide[1].y} stroke="#78dfff" strokeWidth="1.5" strokeDasharray="3 3"/>}
      {guide.map((p,i)=><g key={i}><circle cx={p.x} cy={p.y} r="4.7" fill="#10202e" stroke="#78dfff" strokeWidth="2"/><text x={p.x+7} y={p.y-6} fontSize="11" fill="#fff" paintOrder="stroke" stroke="#0b1720" strokeWidth="2.5">{i===0?'START':'DIRECTION'}</text></g>)}
      <path d={greenPath} stroke="#40f68a" fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <path d={amberPath} stroke="#ffbc52" fill="none" strokeWidth="2" strokeDasharray="2.5 1.5" strokeLinecap="round"/>
      {trace&&<circle cx={trace.start.x} cy={trace.start.y} r="2.8" fill="#3cfa8a" stroke="#102b20" strokeWidth="1"/>}
      {showCandidates&&trace?.candidates.slice(0,50).map((p,i)=><circle key={i} cx={p.x} cy={p.y} r="1.4" fill={p.contrast>=settings.minimumContrast?'#a6f0ca':'#ead4a0'} opacity=".75"/>)}
      {head&&trace&&<g><circle cx={head.x} cy={head.y} r="4.1" fill="#fff" stroke={failed?'#ffb957':'#12b862'} strokeWidth="2"/><line x1={head.x} y1={head.y} x2={head.x+Math.cos(trace.heading)*9} y2={head.y+Math.sin(trace.heading)*9} stroke="#fff" strokeWidth="1.6" strokeLinecap="round"/></g>}
     </svg>
    </div>:<div className="ft-empty">{loading?'Decoding photograph…':'Choose a photograph to begin'}</div>}
    <div className="ft-controls">
     <button className="ft-first" disabled={!ready||!!complete||loading} onClick={play}>{running?'Pause':trace?'Resume trace':'Start trace'}</button>
     <button disabled={!ready||running||!!complete||loading} onClick={step}>Step once</button>
     <button disabled={!ready||running} onClick={resetTrace}>Restart same guide</button>
     <button disabled={!guide.length||running} onClick={clearGuide}>Clear starting points</button>
     <button disabled={!trace||running} onClick={exportTrace}>Download trace report</button>
    </div>
    <div className="ft-legend"><span><i className="ft-dot" style={{background:'#40f68a'}}/>Supported rim</span><span><i className="ft-dot" style={{background:'#ffbc52'}}/>Short evidence gap</span><span><i className="ft-dot" style={{background:'#78dfff'}}/>Your guide</span><span><i className="ft-dot" style={{background:'#fff'}}/>Current location</span></div>
    <p className="ft-caption">Green records measured steps. Amber shows a bounded jump to detected evidence, not a measured edge along the jump. No mask or final cutout is generated.</p>
   </section>
   <aside className="ft-sidebar">
    <div className="ft-card">
     <h2>1. Put a finger on the rim</h2><p>{guide.length===0?'Tap the actual outer rim, away from glare if possible.':guide.length===1?'Now tap a second point a short distance further along the same rim, in the direction you want to travel.':ready?'The cyan guide is ready. Start the trace, or use Step once to inspect each decision.':'The points are too close. Clear the guide and choose two points at least 4 processing pixels apart.'}</p>
     <dl><dt>First tap</dt><dd>{pointText(guide[0])}</dd><dt>Direction tap</dt><dd>{pointText(guide[1])}</dd>{trace&&<><dt>Actual snapped start</dt><dd>{pointText(trace.start)}</dd></>}</dl>
     <p className="ft-small">The guide establishes direction only. It does not set a circle, radius or shape.</p>
    </div>
    <div className="ft-card">
     <h2>2. Watch what it does</h2>
     <div role="status" aria-live={running?'off':'polite'} className={'ft-status'+(failed?' failed':'')}><strong className={'ft-state'+(failed?' failed':'')}>{trace?trace.status==='returned'?'Returned near start':trace.status==='following'?running?'Following edge':'Paused / ready': 'Stopped — '+trace.status:'Waiting for guide'}</strong><p>{trace?.reason??'No trace has been attempted.'}</p></div>
     {trace&&<dl><dt>Recorded steps</dt><dd>{trace.nodes.length-1}</dd><dt>Trace length</dt><dd>{trace.length.toFixed(1)} px</dd><dt>Current differential</dt><dd>{trace.lastContrast.toFixed(1)} / 255</dd><dt>Evidence gaps</dt><dd>{trace.gapCount}</dd><dt>Distance to start</dt><dd>{head?distance(head,trace.start).toFixed(1):'0'} px</dd></dl>}
     {expected.length>0?<div className="ft-score"><h2>Synthetic boundary test</h2>{metrics?<><dl><dt>Trace within 2 px of truth</dt><dd>{(metrics.precision*100).toFixed(1)}%</dd><dt>Known perimeter visited</dt><dd>{(metrics.coverage*100).toFixed(1)}%</dd><dt>Mean distance to rim</dt><dd>{metrics.meanError.toFixed(2)} px</dd><dt>Largest deviation</dt><dd>{metrics.maxError.toFixed(2)} px</dd></dl><p className="ft-small">Measured independently; returning near the start does not imply an accurate perimeter.</p></>:<p className="ft-small">Pause or finish to score against the known perimeter. Truth is never supplied to the tracer.</p>}</div>:<p className="ft-small">Real photograph: no verified boundary available. Inspect the path visually.</p>}
    </div>
    <div className="ft-card">
     <h2>Trace controls</h2><p className="ft-small">Change speed without changing the detected path.</p>
     <label className="ft-field" htmlFor="ft-speed">Speed: {speed} steps/sec<input id="ft-speed" type="range" min="3" max="120" step="3" value={speed} onChange={e=>setSpeed(Number(e.target.value))}/></label>
     <div className="ft-toggles"><label><input type="checkbox" checked={showCandidates} onChange={e=>setShowCandidates(e.target.checked)}/>Show local candidates</label>{expected.length>0&&<label><input type="checkbox" checked={showKnown} onChange={e=>setShowKnown(e.target.checked)}/>Show known test perimeter</label>}</div>
     <details className="ft-options"><summary>Adjust local search</summary><div className="ft-options">
      <label>Step distance (processing px)<input type="number" min="1" max="6" step=".5" value={settings.step} disabled={running} onChange={e=>patch('step',e.target.valueAsNumber)}/></label>
      <label>Minimum same-side contrast<input type="number" min="1" max="100" step="1" value={settings.minimumContrast} disabled={running} onChange={e=>patch('minimumContrast',e.target.valueAsNumber)}/></label>
      <label>Maximum extra gap distance (px)<input type="number" min="0" max="16" step="1" value={settings.maxGap} disabled={running} onChange={e=>patch('maxGap',e.target.valueAsNumber)}/></label>
      <button disabled={running} onClick={()=>{resetTrace();setSettings({...DEFAULT_TRACE_OPTIONS});}}>Reset search settings</button>
     </div></details>
    </div>
    {error&&<p role="alert" className="ft-error">{error}</p>}
   </aside>
  </div>
 </main>;
}
