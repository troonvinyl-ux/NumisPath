import { useState } from 'react';
import { ALGORITHM_LABELS } from '@/lib/numisedge';
import type { LabResult, LabSource } from '@/types/numisedgeLab';
import LabPreview from '@/components/features/numisedge/LabPreview';
import LabMetrics from '@/components/features/numisedge/LabMetrics';
import RadialInspector from '@/components/features/numisedge/RadialInspector';
interface Props { record:LabResult; source:LabSource; zoom:number; pixelated:boolean }
export default function LabResultPanel({record,source,zoom,pixelated}:Props){const [diagnostic,setDiagnostic]=useState(record.images[0]?.id??''),[white,setWhite]=useState(record.result.algorithmId==='outline'||record.result.algorithmId==='threshold'||record.result.algorithmId==='outside'),r=record.result,chosen=record.images.find(i=>i.id===diagnostic)??record.images[0],id=r.algorithmId,diagnosticId=id+'-'+(record.variant??'default');return <article className="ne-result-panel">
 <header><h2>{ALGORITHM_LABELS[id]}{record.variant==='baseline'?' · Grayscale baseline':record.variant==='analysis'?' · Selected analysis':''}</h2><span className={r.success&&!record.error?'ne-success':'ne-warning'}>{record.error?'Execution / export failure':r.success?'Mask returned — inspect validity':'Failed / unreliable output'}</span><p>{r.imageWidth} × {r.imageHeight} processing pixels · {record.executionFailed?'Timing unavailable':r.processingTimeMs.toFixed(1)+' ms core processing'}</p></header>
 {record.error&&<p role="alert" className="ne-warning">{record.error}</p>}<div className="ne-result-images">
 <LabPreview title="1 · Original photograph" url={source.originalUrl} zoom={zoom} pixelated={pixelated}/>
 <div><label className="ne-diagnostic-select" htmlFor={'ne-diag-'+diagnosticId}>2 · Algorithm diagnostic</label><select id={'ne-diag-'+diagnosticId} value={chosen?.id??''} disabled={!record.images.length} onChange={e=>setDiagnostic(e.target.value)}>{record.images.map(i=><option key={i.id} value={i.id}>{i.label}</option>)}</select><LabPreview title={chosen?.label??'No diagnostic returned'} image={chosen} zoom={zoom} pixelated={pixelated}/></div>
 <LabPreview title="3 · Segmentation mask" image={record.images.find(i=>i.id==='mask')} zoom={zoom} pixelated={pixelated}/>
 <LabPreview title="4 · Physical boundary hypothesis" image={record.images.find(i=>i.id==='boundary')} zoom={zoom} pixelated={pixelated}/>
 <div><label className="ne-check"><input type="checkbox" checked={white} onChange={e=>setWhite(e.target.checked)}/>Preview on white (PNG stays transparent)</label><LabPreview title="5 · Transparent PNG (original RGB)" image={record.output} zoom={zoom} checker white={white&&!!record.output} pixelated={pixelated} empty="No cutout; failure remains visible"/></div>
 </div><LabMetrics record={record}/>{record.rawOutput&&<details><summary>Inspect uncleaned raw output</summary><LabPreview title="Raw mask / original RGB" image={record.rawOutput} zoom={zoom} checker pixelated={pixelated}/></details>}
 <details><summary>Limitations and warnings ({r.warnings.length})</summary><ul>{r.warnings.map((w,i)=><li key={i}>{w}</li>)}</ul></details>{r.profiles&&<RadialInspector profiles={r.profiles}/>}
 </article>;}
