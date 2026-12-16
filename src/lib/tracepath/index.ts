import { makeEvidence } from '@/lib/tracepath/evidence';
import { densify, distance, localTangent, signedArea, validate } from '@/lib/tracepath/geometry';
import { investigate } from '@/lib/tracepath/evidence';
import { chooseInitial, finishGuided } from '@/lib/tracepath/seed';
import { refineFence } from '@/lib/tracepath/refine';
import { TRACEPATH_VERSION } from '@/lib/tracepath/types';
import type { TracePathRequest, TracePathResult, TraceProgress } from '@/lib/tracepath/types';
export { TRACEPATH_VERSION, DEFAULT_TIGHTENING } from '@/lib/tracepath/types';
export function tracePath(request:TracePathRequest,progress:(p:TraceProgress)=>void=()=>{}):TracePathResult {
 const start=performance.now(),image=request.processing,o=request.options;
 if(!Number.isInteger(image.width)||!Number.isInteger(image.height)||image.width<16||image.height<16||image.width*image.height>1_000_000||image.data.length!==image.width*image.height*4)throw new Error('Invalid analytical image; use at most one megapixel.');
 if(!Number.isInteger(o.passes)||o.passes<4||o.passes>12||!Number.isFinite(o.searchBand)||o.searchBand<1||o.searchBand>12||!Number.isFinite(o.minimumSignal)||o.minimumSignal<1||o.minimumSignal>8||!Number.isFinite(o.minimumSupport)||o.minimumSupport<.8||o.minimumSupport>1||!Number.isFinite(o.maximumUnresolvedLength)||o.maximumUnresolvedLength<0||o.maximumUnresolvedLength>12||!Number.isFinite(o.stability)||o.stability<0||o.stability>1)throw new Error('Invalid tightening configuration.');
 progress({stage:'Generating local analytical representations'});const atlas=makeEvidence(image),initialStart=performance.now();let initial=request.initial,attempts=1,initialRepresentation='grayscale';
 if(request.mode==='automatic'){progress({stage:'Selecting a supported rim seed and tracing'});const selected=chooseInitial(image,atlas,request.traceOptions);initial=selected.trace;attempts=selected.attempts;initialRepresentation=selected.representation;}
 else if(request.mode!=='refine'){if(request.guide.length!==2||request.guide.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.y<0||p.x>=image.width||p.y>=image.height))throw new Error('Choose two valid manual rim guide points.');initial=finishGuided(image,request.guide[0],request.guide[1],request.traceOptions);}
 if(!initial||!initial.nodes.length||initial.nodes.length>10000||initial.nodes.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)))throw new Error('No valid provisional fence supplied.');
 const initialTimeMs=request.mode==='refine'?(request.initialTimeMs??0):performance.now()-initialStart;
 const closed=initial.status==='returned'&&distance(initial.nodes[0],initial.nodes[initial.nodes.length-1])<=Math.max(3,request.traceOptions.step*1.25);
 // Densification is only along measured provisional segments; no circular fit.
 const raw=initial.nodes.map(p=>({x:p.x,y:p.y})),points=closed?densify(raw):raw,refinementStart=performance.now();
 const passes=closed?refineFence(points,atlas,o,progress):[],last=passes[passes.length-1],finalPoints=last?.points??points,orientation=signedArea(finalPoints)>=0?1:-1;
 const evidence=last?.evidence??finalPoints.map((p,i)=>({...investigate(atlas,p,localTangent(finalPoints,i,orientation),p,o.searchBand,o.minimumSignal),inferred:!!initial.nodes[i]?.bridged}));
 // Closing the last observed endpoint is only acceptable if locally supported.
 const validation=validate(finalPoints,evidence,image.width,image.height,closed,o),refinementTimeMs=performance.now()-refinementStart;
 for(const [a,b] of validation.intersections)for(const i of [a,(a+1)%finalPoints.length,b,(b+1)%finalPoints.length])evidence[i]={...evidence[i],rejected:true,reason:'Invalid perimeter: this segment intersects or touches another non-adjacent segment'};
 const warnings=['Diagnostic support is not measured accuracy or proof that this is the physical coin edge.','Radial seed probes assume one substantial, approximately central object; manual guidance is retained.','Full-resolution PNGs preserve source pixels, but boundary location is limited by the analytical resolution.'];
 if(!closed)warnings.push('The follower stopped at '+initial.status+': '+initial.reason+' Reposition the guide at that section; no mask was produced.');
 if(passes.some(p=>p.rejected))warnings.push('Self-crossing proposals were locally reverted; rejected points remain inspectable.');
 if(o.minimumSupport<.97||o.maximumUnresolvedLength>6)warnings.push('Relaxed evidence settings: exported cutouts are experimental, not a quality acceptance.');
 return {version:TRACEPATH_VERSION,initial,initialTimeMs,refinementTimeMs,processingTimeMs:performance.now()-start,passes,points:finalPoints,evidence,validation,seedMode:request.mode==='automatic'?'automatic':'manual',seedAttempts:attempts,initialRepresentation,warnings};
}
