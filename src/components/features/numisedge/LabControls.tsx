import { Play, Layers, Download, RotateCcw, Save, Upload } from 'lucide-react';
import { toast } from 'sonner';
import type useNumisEdgeLab from '@/hooks/useNumisEdgeLab';
import { ALGORITHM_LABELS, type AlgorithmId } from '@/lib/numisedge';
import { SYNTHETIC_FIXTURES } from '@/lib/numisedge/fixtures/synthetic';
import { samples } from '@/pages/studio/samples';
import { exportJson, exportDiagnostics } from '@/lib/numisedgeExport';
interface Props { lab:ReturnType<typeof useNumisEdgeLab> }
export default function LabControls({lab}:Props){return <section className="ne-controls" aria-label="Experiment controls">
 <div className="ne-field"><label htmlFor="ne-fixture">Test photograph</label><select id="ne-fixture" disabled={lab.busy} value={lab.selected} onChange={e=>lab.select(e.target.value)}><optgroup label="New deterministic synthetic fixtures">{SYNTHETIC_FIXTURES.map(f=><option key={f.id} value={'synthetic:'+f.id}>{f.label}</option>)}</optgroup><optgroup label="Retained controls and real euro photographs">{samples.map(([id,name])=><option key={id} value={id}>{name}</option>)}</optgroup>{lab.selected==='upload'&&<option value="upload">Private uploaded photograph</option>}</select></div>
 <div className="ne-field"><label htmlFor="ne-algorithm">Independent algorithm</label><select id="ne-algorithm" disabled={lab.busy} value={lab.algorithm} onChange={e=>lab.setAlgorithm(e.target.value as AlgorithmId)}>{Object.entries(ALGORITHM_LABELS).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></div>
 <div className="ne-field"><label htmlFor="ne-photo"><Upload size={16}/> Upload photograph (on device only)</label><input id="ne-photo" type="file" accept="image/jpeg,image/png,image/webp" disabled={lab.busy} onChange={e=>{const file=e.target.files?.[0];if(file)lab.upload(file);e.target.value='';}}/></div>
 <div className="ne-actions"><button className="ne-primary" disabled={lab.busy} onClick={()=>void lab.run()}><Play size={16}/>Run selected</button><button disabled={lab.busy} onClick={()=>void lab.run(true)}><Layers size={16}/>Run all five</button>{lab.busy&&<button onClick={lab.cancel}>Cancel</button>}</div>
 <div className="ne-actions ne-secondary-actions"><button disabled={lab.busy} onClick={lab.reset}><RotateCcw size={16}/>Reset method</button><button disabled={lab.busy} onClick={lab.save}><Save size={16}/>Save parameters</button><button disabled={lab.busy} onClick={lab.restore}>Restore saved</button><button disabled={lab.busy} onClick={()=>exportJson(lab.source,lab.results,lab.settings)}><Download size={16}/>Export JSON</button><button disabled={lab.busy||!lab.results.length} onClick={()=>{void exportDiagnostics(lab.source,lab.results,lab.settings).then(()=>toast.success('Diagnostics ZIP downloaded.')).catch(e=>toast.error(e instanceof Error?e.message:'Export failed.'));}}>Download diagnostics ZIP</button></div>
 </section>;}
