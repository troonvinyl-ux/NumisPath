import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ScanLine } from 'lucide-react';
import useNumisEdgeLab from '@/hooks/useNumisEdgeLab';
import { NUMISEDGE_VERSION } from '@/lib/numisedge';
import LabControls from '@/components/features/numisedge/LabControls';
import LabParameters from '@/components/features/numisedge/LabParameters';
import LabResultPanel from '@/components/features/numisedge/LabResultPanel';
import LabPreview from '@/components/features/numisedge/LabPreview';
import '@/pages/studio/studio-test.css';
export default function StudioTest(){
 const lab=useNumisEdgeLab(),[zoom,setZoom]=useState(1),[pixelated,setPixelated]=useState(false);
 useEffect(()=>{void lab.load();const previous=document.title;document.title='NumisEdge · Independent coin photography laboratory';const robots=document.createElement('meta');robots.name='robots';robots.content='noindex,nofollow';document.head.appendChild(robots);return()=>{document.title=previous;robots.remove();};},[]);
 return <main className="ne-lab">
 <header className="ne-topbar"><Link to="/" className="ne-brand">NUMISPATH <span>/ NUMISEDGE</span></Link><Link to="/">Return to NumisPath</Link></header>
 <section className="ne-overview"><div><p className="ne-eyebrow"><ScanLine size={18}/>INDEPENDENT PHOTOGRAPHIC RESEARCH</p><h1>Evidence at the edge.</h1><p>Five independent coin-processing experiments. One unchanged photograph. Inspect the evidence before trusting a cutout.</p></div><aside><strong>NumisEdge {NUMISEDGE_VERSION}</strong><p>Local workers · No paid APIs · No algorithm fusion</p><p>Production identification and photography remain unchanged.</p></aside></section>
 <LabControls lab={lab}/><div className="ne-workspace"><LabParameters lab={lab}/><section className="ne-comparison-zone" aria-label="Comparative results">
 <div className="ne-inspection-bar"><div><h2>Comparative inspection</h2><p>{lab.source?`${lab.source.name} · ${lab.source.image.width} × ${lab.source.image.height} original · ${lab.source.processing.width} × ${lab.source.processing.height} processing`:'Select or upload a photograph'}</p></div><label htmlFor="ne-zoom">Zoom {zoom}×<input id="ne-zoom" type="range" min={1} max={8} step={.5} value={zoom} onChange={e=>setZoom(Number(e.target.value))}/></label><label className="ne-check"><input type="checkbox" checked={pixelated} onChange={e=>setPixelated(e.target.checked)}/>Pixel inspection</label></div>
 <p className="ne-protocol">All methods receive the same processing raster. Scroll inside each enlarged image to inspect boundaries. Cyan errors retain background; red errors remove coin pixels. Confidence is not measured accuracy.</p>
 {lab.source&&<p className="ne-provenance">{lab.source.provenance}{lab.source.truth&&!lab.source.truthVerified?' · Scoring disabled until independently verified':''}</p>}
 <div className="ne-progress" role="status" aria-live="polite">{lab.busy?lab.progress:lab.results.length?`${lab.results.length} independent result${lab.results.length===1?'':'s'} retained`:'Ready for an experiment'}</div>
 {lab.error&&<p role="alert" className="ne-error"><AlertTriangle size={20}/>{lab.error}</p>}
 {lab.source&&lab.results.length?<div className={'ne-results '+(lab.results.length>1?'ne-multiple':'ne-single')}>{lab.results.map((record,i)=><LabResultPanel key={record.result.algorithmId+'-'+i} record={record} source={lab.source!} zoom={zoom} pixelated={pixelated}/>)}</div>:<div className="ne-empty"><LabPreview title="Unchanged original photograph" url={lab.source?.originalUrl} zoom={zoom} pixelated={pixelated} empty={lab.busy?'Decoding original…':'Choose a test photograph'}/><section><h3>Build a reproducible comparison</h3><ol><li>Select a controlled fixture or upload a private photograph.</li><li>Set one method’s parameters, or run all five independently.</li><li>Inspect diagnostics, masks, boundaries and original-resolution PNGs.</li><li>Export the JSON and diagnostic ZIP, including failed results.</li></ol><p>Existing real euro photographs are retained; no verified masks are claimed for them. Upload genuine ancient, hammered, square or polygonal coin photographs for further testing.</p></section></div>}
 </section></div><footer className="ne-footer">Experimental SDK interface {NUMISEDGE_VERSION}. Synthetic fixtures are not real coin photographs. No production replacement, identification, database or licensing infrastructure is enabled.</footer>
 </main>;
}
