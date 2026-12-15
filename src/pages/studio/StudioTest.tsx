import { useEffect, useRef, useState } from 'react';
import { prepareLocalCoin, PHOTO_PIPELINE_VERSION, type LocalCoinAttempt } from '@/lib/localCoinPhoto';
import './studio-test.css';
import { samples } from './samples';

const sampleUrl = (id:string) => '/studio/samples/'+id+'.jpg';
type Run = { result:LocalCoinAttempt; elapsed:number };
export default function StudioTest(){
  const [selected,setSelected]=useState<string>(samples[0][0]);
  const [run,setRun]=useState<Run>();
  const [custom,setCustom]=useState<{file:File;url:string}>();
  const customUrl=useRef<string|null>(null);
  const [busy,setBusy]=useState(false);
  const [background,setBackground]=useState('checker');
  const [revision,setRevision]=useState('');
  const active=useRef<AbortController|null>(null);
  const output=useRef<string|null>(null);
  const clear=()=>{active.current?.abort();active.current=null;if(output.current){URL.revokeObjectURL(output.current);output.current=null;}};
  useEffect(()=>{const controller=new AbortController();fetch('/photo-engine.json',{cache:'no-store',signal:controller.signal}).then(r=>r.ok?r.json():null).then(data=>{if(data?.revision)setRevision(String(data.revision));}).catch(()=>{});return()=>{controller.abort();clear();if(customUrl.current)URL.revokeObjectURL(customUrl.current);};},[]);
  useEffect(()=>{const previous=document.title;document.title='NumisPath · Photo engine test bench';const robots=document.createElement('meta');robots.name='robots';robots.content='noindex,nofollow';document.head.appendChild(robots);return()=>{robots.remove();document.title=previous;};},[]);
  function clearCustom(){if(customUrl.current)URL.revokeObjectURL(customUrl.current);customUrl.current=null;setCustom(undefined);}
  function choose(id:string){clear();clearCustom();setSelected(id);setRun(undefined);setBusy(false);}
  function chooseFile(file:File){clear();clearCustom();const url=URL.createObjectURL(file);customUrl.current=url;setCustom({file,url});setRun(undefined);setBusy(false);}
  async function go(){
    if(active.current)return;
    clear();setRun(undefined);setBusy(true);
    const controller=new AbortController();active.current=controller;
    let start=performance.now();
    try{
      let original:Blob;
      if(custom) original=custom.file;
      else {
        const response=await fetch(sampleUrl(selected),{cache:'no-store',signal:controller.signal});
        if(!response.ok||!response.headers.get('content-type')?.startsWith('image/'))throw new Error('Test photograph unavailable ('+response.status+').');
        original=await response.blob();
      }
      start=performance.now();
      const result=await prepareLocalCoin(original,controller.signal);
      if(active.current!==controller||controller.signal.aborted){if(result.status==='ready')URL.revokeObjectURL(result.url);return;}
      if(result.status==='ready')output.current=result.url;
      setRun({result,elapsed:performance.now()-start});
    }catch(error){
      if(active.current===controller&&!controller.signal.aborted)setRun({result:{status:'fallback',message:error instanceof Error?error.message:String(error)},elapsed:performance.now()-start});
    }finally{if(active.current===controller){active.current=null;setBusy(false);}}
  }
  const ready=run?.result.status==='ready'?run.result:undefined;
  return <main className="np-studio">
    <header className="np-studio-head"><a href="/" className="np-studio-brand">NumisPath</a><a href="/studio/coins">Listing studio →</a></header>
    <h1>Photo engine test bench</h1>
    <p className="np-studio-meta">Live engine: <code>{PHOTO_PIPELINE_VERSION}</code>{revision&&<> · Build <code>{revision.slice(0,10)}</code></>}</p>
    <section className="np-studio-controls">
      <label htmlFor="np-sample">Test coin</label><div className="np-studio-picker"><select id="np-sample" value={selected} onChange={e=>choose(e.target.value)}>{samples.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select><button type="button" onClick={()=>void go()} disabled={busy}>{busy?'Running…':'Go'}</button>{busy&&<button type="button" className="np-studio-secondary" onClick={()=>{clear();setBusy(false);setRun(undefined);}}>Cancel</button>}</div>
      <div className="np-studio-custom"><label>Optional: test a private photograph <input type="file" accept="image/*" onChange={e=>{const file=e.target.files?.[0];if(file)chooseFile(file);e.target.value='';}}/></label>{custom&&<button type="button" className="np-studio-secondary" onClick={()=>choose(selected)}>Use preset instead</button>}</div>
      {custom&&<p className="np-studio-meta">Testing {custom.file.name} (on device only)</p>}
    </section>
    <div className="np-studio-comparison">
      <section><div className="np-studio-panel-head"><h2>Original photograph</h2></div><div className="np-studio-photo"><img key={custom?.url??selected} src={custom?.url??sampleUrl(selected)} alt={'Unmodified test coin '+selected}/></div></section>
      <section><div className="np-studio-panel-head"><h2>Current result</h2><label className="np-studio-bg"><span>Background</span><select aria-label="Preview background" value={background} onChange={e=>setBackground(e.target.value)}><option value="checker">Transparent</option><option value="white">White</option><option value="black">Black</option></select></label></div>
      <div className={'np-studio-photo np-studio-'+background} aria-live="polite">{ready?<img src={ready.url} alt={'Actual processed test coin '+selected}/>:<div className="np-studio-empty">{busy?'Processing original…':run?'No cutout returned':'Select a coin and press Go'}</div>}</div></section>
    </div>
    <section className="np-studio-result" aria-live="polite">
      {run?<><div className="np-studio-result-line"><strong className={ready?'np-studio-success':'np-studio-failure'}>{ready?'Cutout returned — inspect edges':'No accepted cutout'}</strong><span>{(run.elapsed/1000).toFixed(2)} s</span>{ready&&<span>{ready.width} × {ready.height} px</span>}</div>
      {!ready&&run.result.status==='fallback'&&<p role="alert">{run.result.message}</p>}{ready&&<a className="np-studio-download" href={ready.url} download={'numispath-test-'+(custom?'custom':selected)+'.png'}>Download actual PNG</a>}</>:<p>Every run uses the current shared photo-processing function. No identification, paid API calls or inventory changes.</p>}
    </section>
    <p className="np-studio-meta">Initial fixtures: 150 × 150 real euro coin photos from <a href="/studio/samples/README.txt">coins-dataset (MIT)</a>. Use a private photo to test full-resolution or ancient coins.</p>
  </main>;
}
