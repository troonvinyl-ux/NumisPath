import {useState} from 'react';
import PublicHeader from '@/components/layout/PublicHeader';
import {createPrecisionSvg,createPrecisionPdf,createPrecisionPng,precisionPreviewUri} from '@/services/precisionLabelService';
import type {PrecisionLayout} from '@/constants/precisionLabel';
export default function PrecisionLabel(){
 const [layout,setLayout]=useState<PrecisionLayout>('label');
 function download(format:'svg'|'pdf'|'png'){
  const data=format==='svg'?createPrecisionSvg(layout):format==='pdf'?createPrecisionPdf(layout):createPrecisionPng(layout,600);
  const url=URL.createObjectURL(new Blob([typeof data==='string'?data:new Uint8Array(data)],{type:format==='svg'?'image/svg+xml':format==='pdf'?'application/pdf':'image/png'})),a=document.createElement('a');a.href=url;a.download='NumisPath-NPPS-1-'+layout+'.'+format;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 return <><PublicHeader/><main id="main-content" className="mx-auto max-w-3xl p-6 space-y-5"><h1 className="text-3xl font-semibold">Precision Scan Label</h1><p>Print at Actual size (100%). Check both 0–40 mm rulers against a physical ruler. The 45 × 45 mm square must be flat; keep all four markers visible when photographing your coin.</p><label>Paper size<select className="field" value={layout} onChange={e=>setLayout(e.target.value as PrecisionLayout)}><option value="label">75 × 65 mm label</option><option value="sheet">4 × 6 inch sheet</option></select></label><img src={precisionPreviewUri(layout)} alt="Exact NPPS-1 print artwork" className="max-w-full bg-white" style={{width:layout==='label'?'75mm':'101.6mm'}}/><div className="flex flex-wrap gap-2">{(['pdf','svg','png'] as const).map(format=><button key={format} className="secondary-button" onClick={()=>download(format)}>Download {format.toUpperCase()}</button>)}</div><p className="text-sm text-muted-foreground">The screen preview is not a measuring instrument. Diameter is an optical estimate; weight is entered separately.</p></main></>;
}
