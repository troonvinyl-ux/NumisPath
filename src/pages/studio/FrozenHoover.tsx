import { useState,useEffect } from 'react';
import { Link } from 'react-router-dom';
import { PixelHooverCanvas,exportExactCutoutBlob } from '../../components/PixelHooverCanvas';
import { useCoinWorker } from '../../hooks/useCoinWorker';
import { HOOVER_STUDIO_VERSION } from '../../lib/pixelhoover/studio';
import type { ExactCutoutResult } from '../../lib/pixelhoover/frozenCoinEngine';
import './frozen-hoover.css';
export default function FrozenHoover(){
 const {processFile,cancel,isProcessing,error,lastDurationMs,lastMode}=useCoinWorker();
 const [cutout,setCutout]=useState<ExactCutoutResult>(),[running,setRunning]=useState(true),[fence,setFence]=useState(false),[speed,setSpeed]=useState(132),[backdrop,setBackdrop]=useState<'dark'|'light'>('dark'),[exportError,setExportError]=useState('');
 useEffect(()=>{const meta=document.createElement('meta');meta.name='robots';meta.content='noindex,nofollow';document.head.appendChild(meta);return()=>meta.remove();},[]);
 const upload=async(file:File)=>{setCutout(undefined);setExportError('');try{setCutout(await processFile(file));}catch{/* Hook exposes the error. */}};
 const save=async()=>{if(!cutout)return;try{setExportError('');const blob=await exportExactCutoutBlob(cutout),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=cutout.imageId.replace(/\.[^.]+$/,'')+'-transparent.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(e){setExportError(e instanceof Error?e.message:'Download failed.');}};
 return <main className="fh-page">
  <header><Link to="/studio">NumisPath / Studio</Link><Link to="/studio/pixel-hoover">Legacy experiment</Link></header>
  <h1>Pixel Hoover <em>Quad</em></h1><p>Frozen scanner {HOOVER_STUDIO_VERSION.replace('pixel-hoover-quad-','')} · Local processing only</p>
  <section className="fh-controls"><label>Original coin photograph<input type="file" accept="image/jpeg,image/png,image/webp" disabled={isProcessing} onChange={e=>{const f=e.target.files?.[0];if(f)void upload(f);e.currentTarget.value='';}}/></label>{isProcessing&&<button onClick={cancel}>Cancel</button>}
  {cutout&&<><button onClick={()=>setRunning(v=>!v)}>{running?'Pause':'Resume'}</button><label>Speed <input type="range" min={30} max={300} value={speed} onChange={e=>setSpeed(+e.target.value)}/></label><label><input type="checkbox" checked={fence} onChange={e=>setFence(e.target.checked)}/> Show fence</label><button onClick={()=>setBackdrop(v=>v==='dark'?'light':'dark')}>{backdrop==='dark'?'White':'Black'} backdrop</button><button onClick={()=>void save()}>Download PNG</button></>}
  </section>
  <p role="status">{isProcessing?'Processing locally…':cutout?cutout.imageId+' · '+cutout.width+' × '+cutout.height+' · '+Math.round(lastDurationMs??0)+' ms '+(lastMode??'local'):'Choose an original photo.'}</p>
  {(error||exportError)&&<p role="alert">{error||exportError}</p>}
  {cutout&&<section className="fh-results"><div><h2>Hoover simulation</h2><PixelHooverCanvas cutout={cutout} isRunning={running} speed={speed} showFenceOverlay={fence} backdrop={backdrop}/></div><div><h2>Black backdrop</h2><PixelHooverCanvas cutout={cutout} animate={false}/></div><div><h2>White backdrop</h2><PixelHooverCanvas cutout={cutout} animate={false} backdrop="light"/></div></section>}
 </main>;
}
