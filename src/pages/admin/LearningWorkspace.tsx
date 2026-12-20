import {useCallback,useEffect,useRef,useState,type PointerEvent} from 'react';
import {Link} from 'react-router-dom';
import {Brush,Eraser,Undo2,Redo2,Lasso,Upload,ZoomIn,ZoomOut,CheckCircle2,ShieldCheck,Eye,Image as ImageIcon} from 'lucide-react';
import {MaskEditorEngine,DEFAULT_REFINEMENT,checkDimensions,refineMask,type Point,type Refinement} from '@/lib/learningLab/maskEditorEngine';
import {ACTIVE_LAB_ENGINE,getActiveLabEngine,SWISH_DATASET_UPLOADS_ENABLED,type LabEngineVersion} from '@/lib/learningLab/engineConfig';
import {approveDatasetPair,sha256,type Morphology,type PreparedPair,type VerifiedManifest} from '@/lib/learningLab/swishDatasetService';
import {logInference,type InferenceRun} from '@/lib/learningLab/inferenceLog';
import {buildLocalReviewArchive} from '@/lib/learningLab/localReviewArchive';

type Tool='restore'|'erase'|'lasso-restore'|'lasso-erase';
type Loaded={file:File;bitmap:ImageBitmap;w:number;h:number;version:LabEngineVersion;editor:MaskEditorEngine};
const accepted=(f:File)=>['image/jpeg','image/png','image/webp'].includes(f.type);
function workerRequest<T>(req:object,transfer:Transferable[],workerRef:{current:Worker|null}):Promise<T>{
 return new Promise((resolve,reject)=>{
  const w=new Worker(new URL('../../workers/numisEdgeLearning.worker.ts',import.meta.url),{type:'module'});workerRef.current=w;
  const clean=()=>{w.terminate();if(workerRef.current===w)workerRef.current=null;};
  w.onmessage=e=>{clean();if(e.data.kind==='error')reject(Error(e.data.message));else resolve(e.data as T)};
  w.onerror=e=>{clean();reject(Error(e.message||'Image worker failed'))};
  w.postMessage(req,transfer);
 });
}
const previewColors=['#111318','#f8fafc','#858d99'];
function paint(canvas:HTMLCanvasElement,bitmap:ImageBitmap,mask:Uint8Array,w:number,h:number,backdrop?:string,overlay=false,raw=false){
 canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d')!;ctx.clearRect(0,0,w,h);
 if(overlay){
  if(raw)return;
  const p=ctx.createImageData(w,h);for(let i=0;i<mask.length;i++)if(mask[i]===0){const j=i*4;p.data[j]=218;p.data[j+1]=38;p.data[j+2]=95;p.data[j+3]=118;}
  ctx.putImageData(p,0,0);return;
 }
 ctx.drawImage(bitmap,0,0,w,h);
 if(raw)return;
 const p=ctx.getImageData(0,0,w,h);for(let i=0;i<mask.length;i++)p.data[i*4+3]=mask[i];
 ctx.putImageData(p,0,0);
 if(backdrop){ctx.globalCompositeOperation='destination-over';
  if(backdrop==='checker'){for(let y=0;y<h;y+=12)for(let x=0;x<w;x+=12){ctx.fillStyle=(Math.floor(x/12)+Math.floor(y/12))%2?'#dce1e6':'#a7b2bc';ctx.fillRect(x,y,12,12)}}
  else{ctx.fillStyle=backdrop;ctx.fillRect(0,0,w,h);}
  ctx.globalCompositeOperation='source-over';}
}
export function LearningWorkspace({operatorId}:{operatorId:string}){
 const [loaded,setLoaded]=useState<Loaded|null>(null),[queue,setQueue]=useState<File[]>([]),[busy,setBusy]=useState(''),[error,setError]=useState('');
 const [tool,setTool]=useState<Tool>('erase'),[radius,setRadius]=useState(22),[hardness,setHardness]=useState(85);
 const [settings,setSettings]=useState<Refinement>({...DEFAULT_REFINEMENT}),[zoom,setZoom]=useState(1),[hide,setHide]=useState(false),[overlay,setOverlay]=useState(true);
 const [holdout,setHoldout]=useState(false),[morphology,setMorphology]=useState<Morphology|'unset'>('unset');
 const [checker,setChecker]=useState(false);
 const [localReviewed,setLocalReviewed]=useState(false);
 const [prepared,setPrepared]=useState<PreparedPair|null>(null),[confirmed,setConfirmed]=useState(false),[saved,setSaved]=useState<VerifiedManifest|null>(null);
 const [revision,setRevision]=useState(0),[lasso,setLasso]=useState<Point[]>([]);
 const input=useRef<HTMLInputElement>(null),base=useRef<HTMLCanvasElement>(null),edit=useRef<HTMLCanvasElement>(null),preview=useRef<(HTMLCanvasElement|null)[]>([]),container=useRef<HTMLDivElement>(null);
 const worker=useRef<Worker|null>(null),resource=useRef<ImageBitmap|null>(null),live=useRef(true),last=useRef<Point|null>(null),raf=useRef(0),loadingFile=useRef(false);
 const invalidate=()=>{setPrepared(null);setConfirmed(false);setSaved(null);setLocalReviewed(false)};
 const update=()=>{if(!raf.current)raf.current=requestAnimationFrame(()=>{raf.current=0;setRevision(v=>v+1)})};
 useEffect(()=>{live.current=true;return()=>{live.current=false;worker.current?.terminate();resource.current?.close();cancelAnimationFrame(raf.current)}},[]);
 const openFile=async(file:File)=>{
  if(loadingFile.current||busy)return;loadingFile.current=true;setBusy('Finding the original rim…');setError('');
  let bmp:ImageBitmap|undefined,run:InferenceRun|undefined;
  try{
   if(!accepted(file))throw Error('Choose an original JPEG, PNG or WebP photograph.');
   if(file.size>30_000_000)throw Error('Original exceeds the 30 MB upload limit.');
   bmp=await createImageBitmap(file,{imageOrientation:'from-image'});
   const w=bmp.width,h=bmp.height;checkDimensions(w,h);
   const version=await getActiveLabEngine();const hash=await sha256(file);run={id:crypto.randomUUID(),timestamp:new Date().toISOString(),source_sha256:hash,width:w,height:h,engine_version:version,status:'unverified',outcome:'started'};logInference(operatorId,run);
   const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d',{willReadFrequently:true})!;
   ctx.drawImage(bmp,0,0);const data=ctx.getImageData(0,0,w,h).data;c.width=c.height=1;
   const result=await workerRequest<{kind:'prediction';mask:Uint8Array;version:LabEngineVersion}>({kind:'predict',width:w,height:h,data,version},[data.buffer],worker);
   logInference(operatorId,{...run,outcome:'predicted'});
   const recommendation=parseInt(hash.slice(0,8),16)/0x100000000<.18;
   if(!live.current){bmp.close();return;}
   resource.current?.close();resource.current=bmp;bmp=undefined;
   setLoaded({file,bitmap:resource.current,w,h,version:result.version,editor:new MaskEditorEngine(w,h,result.mask)});
   setHoldout(recommendation);setMorphology('unset');setZoom(1);setLasso([]);setSettings({...DEFAULT_REFINEMENT});setHide(false);setChecker(false);invalidate();update();
  }catch(e){bmp?.close();if(run)try{logInference(operatorId,{...run,outcome:'failed'})}catch{/* do not hide the actual error */}if(live.current)setError(e instanceof Error?e.message:String(e))}
  finally{loadingFile.current=false;if(live.current)setBusy('')}
 };
 const addFiles=(files:FileList|File[])=>{
  const images=Array.from(files).filter(accepted);if(!images.length){setError('Choose original JPEG, PNG or WebP photographs.');return;}
  if(loaded||busy){setQueue(q=>[...q,...images]);return;}
  const [first,...rest]=images;setQueue(q=>[...q,...rest]);void openFile(first);
 };
 const selectNext=()=>{if(!queue.length)return;if(loaded&&!saved&&!localReviewed&&!window.confirm('Leave this unapproved mask and open the next photograph?'))return;const [first,...rest]=queue;setQueue(rest);void openFile(first)};
 const [pw,ph]=loaded?[Math.max(1,Math.round(loaded.w*Math.min(1,850/Math.max(loaded.w,loaded.h)))),Math.max(1,Math.round(loaded.h*Math.min(1,850/Math.max(loaded.w,loaded.h))))]:[1,1];
 const stageRatio=loaded?Math.min(1,850*zoom/Math.max(loaded.w,loaded.h)):1;
 const sw=loaded?Math.max(1,Math.round(loaded.w*stageRatio)):1,sh=loaded?Math.max(1,Math.round(loaded.h*stageRatio)):1;
 useEffect(()=>{
  if(!loaded||!base.current)return;paint(base.current,loaded.bitmap,new Uint8Array(),sw,sh,undefined,false,true);
 },[loaded,sw,sh]);
 useEffect(()=>{
  if(!loaded||!edit.current)return;
  const sample=(w:number,h:number)=>{
   if(prepared){const m=new Uint8Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)m[y*w+x]=prepared.verified[Math.min(loaded.h-1,Math.floor((y+.5)*loaded.h/h))*loaded.w+Math.min(loaded.w-1,Math.floor((x+.5)*loaded.w/w))];return m;}
   const ratio=Math.min(w/loaded.w,h/loaded.h);
   return refineMask(loaded.editor.preview(w,h),w,h,{...settings,feather:Math.round(settings.feather*ratio),choke:Math.round(settings.choke*ratio)});
  };
  const stageMask=sample(sw,sh);
  if(checker&&!hide)paint(edit.current,loaded.bitmap,stageMask,sw,sh,'checker');
  else paint(edit.current,loaded.bitmap,stageMask,sw,sh,undefined,true,hide||!overlay);
  if(lasso.length){const c=edit.current.getContext('2d')!;c.beginPath();lasso.forEach((p,i)=>i?c.lineTo(p.x*sw/loaded.w,p.y*sh/loaded.h):c.moveTo(p.x*sw/loaded.w,p.y*sh/loaded.h));c.strokeStyle='#f6d181';c.lineWidth=2;c.stroke();for(const p of lasso){c.fillStyle='#f6d181';c.fillRect(p.x*sw/loaded.w-2,p.y*sh/loaded.h-2,4,4);}}
  const mask=sw===pw&&sh===ph?stageMask:sample(pw,ph);
  for(let i=0;i<3;i++)if(preview.current[i])paint(preview.current[i]!,loaded.bitmap,mask,pw,ph,previewColors[i]);
 },[loaded,pw,ph,sw,sh,revision,settings,hide,overlay,checker,prepared,lasso]);
 const undo=useCallback((redo=false)=>{if(!loaded||busy||saved)return;redo?loaded.editor.redo():loaded.editor.undo();invalidate();update()},[loaded,busy,saved]);
 useEffect(()=>{
  const key=(e:KeyboardEvent)=>{if(e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement||e.target instanceof HTMLTextAreaElement)return;
   if(e.code==='Space'){e.preventDefault();setHide(true);}
   if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();undo(e.shiftKey);}
   if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();undo(true);}
   if(e.key.toLowerCase()==='b')setTool('restore');if(e.key.toLowerCase()==='e')setTool('erase');if(e.key==='Escape')setLasso([]);
  };const up=(e:KeyboardEvent)=>{if(e.code==='Space')setHide(false)};const blur=()=>setHide(false);
  window.addEventListener('keydown',key);window.addEventListener('keyup',up);window.addEventListener('blur',blur);
  return()=>{window.removeEventListener('keydown',key);window.removeEventListener('keyup',up);window.removeEventListener('blur',blur)};
 },[undo]);
 const pos=(e:PointerEvent<HTMLCanvasElement>):Point=>{const r=e.currentTarget.getBoundingClientRect();return {x:(e.clientX-r.left)*loaded!.w/r.width,y:(e.clientY-r.top)*loaded!.h/r.height}};
 const down=(e:PointerEvent<HTMLCanvasElement>)=>{if(!loaded||busy||saved||e.button!==0)return;e.preventDefault();const p=pos(e);invalidate();
  if(tool.startsWith('lasso')){setLasso(q=>[...q,p]);return;}
  e.currentTarget.setPointerCapture(e.pointerId);last.current=p;loaded.editor.begin();loaded.editor.stroke(p,p,radius,hardness/100,tool==='restore');update();
 };
 const move=(e:PointerEvent<HTMLCanvasElement>)=>{if(!last.current||!loaded||busy||saved)return;const p=pos(e);loaded.editor.stroke(last.current,p,radius,hardness/100,tool==='restore');last.current=p;update()};
 const end=()=>{if(last.current&&loaded){last.current=null;loaded.editor.commit();update()}};
 const finishLasso=()=>{if(!loaded||lasso.length<3)return;loaded.editor.lasso(lasso,tool==='lasso-restore');setLasso([]);invalidate();update()};
 const changeSetting=(key:keyof Refinement,value:number)=>{setSettings(s=>({...s,[key]:value}));invalidate()};
 const prepare=async()=>{if(!loaded||busy||saved||lasso.length)return;setBusy('Preparing full-resolution binary mask…');setError('');setConfirmed(false);
  try{loaded.editor.commit();const raw=loaded.editor.baseline(),edited=loaded.editor.snapshot();
   const pair=await workerRequest<PreparedPair>({kind:'export',width:loaded.w,height:loaded.h,raw,edited,settings},[raw.buffer,edited.buffer],worker);
   if(live.current)setPrepared(pair);
  }catch(e){if(live.current)setError(e instanceof Error?e.message:String(e))}finally{if(live.current)setBusy('')}
 };
 const save=async()=>{if(!SWISH_DATASET_UPLOADS_ENABLED||!loaded||!prepared||!confirmed||busy||saved||morphology==='unset')return;setBusy('Saving verified pair to private SWISH storage…');setError('');
  try{const manifest=await approveDatasetPair({original:loaded.file,pair:prepared,operatorId,approved:confirmed,engineVersion:loaded.version,holdout,morphology,width:loaded.w,height:loaded.h});if(live.current){setSaved(manifest);setConfirmed(false);}}
  catch(e){if(live.current)setError(e instanceof Error?e.message:String(e))}finally{if(live.current)setBusy('')}
 };
 const download=(blob:Blob,name:string)=>{const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
 const approveLocal=async()=>{
  if(!loaded||!prepared||!confirmed||busy||morphology==='unset')return;
  setBusy('Preparing local reviewed ZIP…');setError('');
  try{
   const zip=await buildLocalReviewArchive({original:loaded.file,pair:prepared,operatorId,engineVersion:loaded.version,holdout,morphology,width:loaded.w,height:loaded.h,approved:confirmed});
   if(live.current){download(zip,'NumisEdge-'+loaded.file.name.replace(/\.[^.]+$/,'')+'-review.zip');setLocalReviewed(true);}
  }catch(e){if(live.current)setError(e instanceof Error?e.message:String(e))}
  finally{if(live.current)setBusy('')}
 };
 const locked=!!busy||!!saved;const disabled=!loaded||locked;
 return <main className="nel">
  <header className="nel-header"><div><Link to="/" className="nel-brand">NUMISPATH</Link><h1>NumisEdge <span>Learning Lab</span></h1></div><div className="nel-badge"><ShieldCheck size={15}/> Owner workspace · {SWISH_DATASET_UPLOADS_ENABLED?'Dataset enabled':'Local test mode'} · {loaded?.version||ACTIVE_LAB_ENGINE}</div></header>
  <div className="nel-body">
   <section className="nel-panel nel-queue" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!busy)addFiles(e.dataTransfer.files)}}>
    <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={e=>{if(e.target.files)addFiles(e.target.files);e.target.value=''}}/>
    <button className="nel-button nel-primary" disabled={!!busy} onClick={()=>input.current?.click()}><Upload size={17}/> Add originals</button>
    <div className="nel-filename"><strong>{loaded?.file.name||'Drop original coin photographs here'}</strong><small>{loaded?loaded.w+' × '+loaded.h+' · Original bytes retained':'JPEG, PNG or WebP · up to 13 MP'}</small></div>
    <button className="nel-button" disabled={!queue.length||!!busy} onClick={selectNext}>Next ({queue.length})</button>
   </section>
   {busy&&<p className="nel-status" role="status">{busy}</p>}{error&&<p className="nel-error" role="alert">{error}</p>}
   {!loaded?<section className="nel-panel nel-empty"><ImageIcon size={46}/><h2>Start with an original photograph</h2><p>The frozen engine provides an unverified starting mask. {SWISH_DATASET_UPLOADS_ENABLED?'No photo is uploaded until you approve it.':'Your photographs stay on this device.'}</p></section>:<>
    <div className="nel-grid">
     <section className="nel-panel nel-workspace">
      <div className="nel-panel-head"><div><h2>Mask editor</h2><small>{saved?'Verified':prepared?'Final mask preview':'Unverified'} · Pink indicates excluded pixels</small></div>
       <div className="nel-actions"><button title="Undo (Ctrl+Z)" className="nel-icon" disabled={disabled||!loaded.editor.canUndo} onClick={()=>undo()}><Undo2 size={19}/></button><button title="Redo (Ctrl+Y)" className="nel-icon" disabled={disabled||!loaded.editor.canRedo} onClick={()=>undo(true)}><Redo2 size={19}/></button>
       <button title="Zoom out" className="nel-icon" disabled={zoom<=1} onClick={()=>setZoom(z=>Math.max(1,z-.5))}><ZoomOut size={18}/></button><span>{Math.round(zoom*100)}%</span><button title="Zoom in" className="nel-icon" disabled={zoom>=4} onClick={()=>setZoom(z=>Math.min(4,z+.5))}><ZoomIn size={18}/></button></div></div>
      <div className="nel-stage" ref={container}><div className="nel-image" style={{width:zoom*100+'%',aspectRatio:pw+'/'+ph,maxWidth:zoom===1?'100%':undefined}}>
       <canvas ref={base} aria-label="Untouched full photograph"/><canvas ref={edit} aria-label="Editable mask" className="nel-overlay" onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}/>
      </div></div>
      <div className="nel-actions nel-bottom"><button className="nel-button" onClick={()=>{setChecker(false);setOverlay(v=>!v)}}><Eye size={16}/>{overlay?'Hide overlay':'Show overlay'}</button><button className="nel-button" aria-pressed={checker} onClick={()=>setChecker(v=>!v)}>{checker?'Return to overlay':'Checkerboard'}</button><span className="nel-muted">Hold Space to inspect original · B restore · E erase</span></div>
     </section>
     <aside className="nel-panel nel-controls"><h2>Refine mask</h2><div className="nel-toolgrid">{([
      ['restore','Restore',Brush],['erase','Erase',Eraser],['lasso-restore','Lasso +',Lasso],['lasso-erase','Lasso −',Lasso]
     ] as const).map(([t,label,Icon])=><button key={t} disabled={disabled} className={'nel-button '+(tool===t?'nel-selected':'')} onClick={()=>{setTool(t);setLasso([])}}><Icon size={17}/>{label}</button>)}</div>
      {tool.startsWith('lasso')&&<div className="nel-lasso"><small>Tap at least three polygon corners, then apply.</small><button disabled={disabled||lasso.length<3} className="nel-button" onClick={finishLasso}>Apply polygon ({lasso.length})</button><button className="nel-button" onClick={()=>setLasso([])}>Cancel polygon</button></div>}
      <label>Brush radius <output>{radius}px</output><input disabled={disabled} type="range" min="1" max="160" value={radius} onChange={e=>setRadius(+e.target.value)}/></label>
      <label>Brush hardness <output>{hardness}%</output><input disabled={disabled} type="range" min="0" max="100" value={hardness} onChange={e=>setHardness(+e.target.value)}/></label>
      <hr/><label>Mask threshold <output>{settings.threshold}</output><input disabled={disabled} type="range" min="1" max="255" value={settings.threshold} onChange={e=>changeSetting('threshold',+e.target.value)}/></label>
      <label>Edge feathering <output>{settings.feather}px</output><input disabled={disabled} type="range" min="0" max="24" value={settings.feather} onChange={e=>changeSetting('feather',+e.target.value)}/></label>
      <label>Choke / contract <output>{settings.choke}px</output><input disabled={disabled} type="range" min="0" max="24" value={settings.choke} onChange={e=>changeSetting('choke',+e.target.value)}/></label>
      <small>Controls affect alpha only. Final training mask is binary, at original resolution.</small>
      <button className="nel-button" disabled={disabled} onClick={()=>{loaded.editor.reset();setSettings({...DEFAULT_REFINEMENT});setLasso([]);invalidate();update()}}>Reset to baseline</button>
     </aside>
    </div>
    <section className="nel-panel nel-previews"><div className="nel-panel-head"><div><h2>Cutout inspection</h2><small>{prepared?'Exact binary mask, displayed at preview resolution':'Scaled interactive preview · prepare the full-resolution mask before approving'}</small></div>{prepared&&<button className="nel-button" onClick={()=>download(prepared.verifiedPng,'ground_truth_mask.png')}>Download mask</button>}</div>
     <div className="nel-triple">{['Dark','Light','Neutral'].map((name,i)=><figure key={name}><canvas ref={el=>preview.current[i]=el} aria-label={name+' background preview'}/><figcaption>{name}</figcaption></figure>)}</div>
    </section>
    <section className="nel-panel nel-approval"><div><h2>Dataset approval</h2><p className="nel-muted">Original and both full-resolution masks remain separate. {SWISH_DATASET_UPLOADS_ENABLED?'Holdout examples cannot be reassigned to training.':'Test mode: reviewed pairs download as a ZIP on your device. SWISH uploads are disabled until private storage is verified.'}</p></div>
     <div className="nel-approval-fields"><label>Coin morphology<select disabled={locked} value={morphology} onChange={e=>{setMorphology(e.target.value as Morphology|'unset');setConfirmed(false);setLocalReviewed(false)}}><option value="unset">Select shape</option><option value="round">Round</option><option value="hammered">Hammered</option><option value="square">Square</option><option value="irregular">Irregular</option></select></label>
      <label className="nel-check"><input type="checkbox" checked={holdout} disabled={locked} onChange={e=>{setHoldout(e.target.checked);setConfirmed(false);setLocalReviewed(false)}}/> Golden holdout set</label></div>
     {saved?<div className="nel-success" role="status"><CheckCircle2 size={20}/> Verified and saved to {saved.is_benchmark_holdout?'Golden Holdout':'Training Set'} · {saved.human_correction_diff_percent.toFixed(3)}% corrected</div>:<>
     {prepared?<><p className="nel-diff">Correction difference: <strong>{prepared.stats.diffPercent.toFixed(3)}%</strong> of original photograph pixels</p><label className="nel-check"><input disabled={locked} type="checkbox" checked={confirmed} onChange={e=>{setConfirmed(e.target.checked);if(!e.target.checked)setLocalReviewed(false)}}/> I have inspected the physical rim and approve this full-resolution mask.</label><button disabled={locked||!confirmed||morphology==='unset'} className="nel-primary nel-button" onClick={()=>void (SWISH_DATASET_UPLOADS_ENABLED?save():approveLocal())}><CheckCircle2 size={18}/> {SWISH_DATASET_UPLOADS_ENABLED?'Approve & Save to Learning Lab':'Approve & Download Review ZIP'}</button>{localReviewed&&<div className="nel-success" role="status"><CheckCircle2 size={20}/> Local review approved. ZIP prepared for download; nothing uploaded to SWISH.</div>}</>:<button disabled={disabled||lasso.length>0} className="nel-primary nel-button" onClick={()=>void prepare()}>Prepare final mask for review</button>}
     </>}
    </section>
   </>}
  </div>
 </main>;
}
