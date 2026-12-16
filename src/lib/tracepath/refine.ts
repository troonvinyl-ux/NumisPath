import { investigate } from '@/lib/tracepath/evidence';
import type { EvidenceAtlas } from '@/lib/tracepath/evidence';
import { crossings, distance, localTangent, signedArea, validate } from '@/lib/tracepath/geometry';
import type { BoundaryEvidence, RefinementPass, TighteningOptions, TracePoint, TraceProgress } from '@/lib/tracepath/types';
interface Candidate { point:TracePoint; evidence:BoundaryEvidence; shift:number }
export function refineFence(initial:TracePoint[],atlas:EvidenceAtlas,options:TighteningOptions,progress:(p:TraceProgress)=>void):RefinementPass[] {
 let points=initial.map(p=>({...p}));const anchors=initial.map(p=>({...p})),passes:RefinementPass[]=[];
 for(let pass=0;pass<options.passes;pass++){
  const start=performance.now(),band=Math.max(.5,options.searchBand*Math.pow(.68,pass)),orientation=signedArea(points)>=0?1:-1,step=band>2?.5:.25;
  const candidates=points.map((p,i)=>{const t=localTangent(points,i,orientation),normal={x:-t.y,y:t.x},current=investigate(atlas,p,t,anchors[i],options.searchBand,options.minimumSignal),list:Candidate[]=[{point:p,evidence:current,shift:0}];
   for(let shift=-band;shift<=band+.001;shift+=step){if(Math.abs(shift)<.1)continue;const q={x:p.x+normal.x*shift,y:p.y+normal.y*shift},e=investigate(atlas,q,t,anchors[i],options.searchBand,options.minimumSignal);if(e.reliable&&e.score>current.score+.06)list.push({point:q,evidence:{...e,displacement:Math.abs(shift)},shift});}
   return list.sort((a,b)=>(b.evidence.score-Math.abs(b.shift)*.06)-(a.evidence.score-Math.abs(a.shift)*.06)).slice(0,6).concat(list.filter(c=>c.shift===0));});
  // Independent forward/backward neighbourhood decisions, reconciled locally.
  const solve=(reverse:boolean)=>{const chosen:Candidate[]=new Array(points.length);let previous=0;for(let k=0;k<points.length;k++){const i=reverse?points.length-1-k:k;chosen[i]=candidates[i].reduce((best,c)=>c.evidence.score-Math.abs(c.shift)*.06-Math.abs(c.shift-previous)*.10>best.evidence.score-Math.abs(best.shift)*.06-Math.abs(best.shift-previous)*.10?c:best);previous=chosen[i].shift;}return chosen;};
  const forward=solve(false),backward=solve(true),chosen=forward.map((f,i)=>{const b=backward[i];if(Math.abs(f.shift-b.shift)>.75){const original=candidates[i].find(c=>c.shift===0)!;if(Math.max(f.evidence.score,b.evidence.score)-original.evidence.score<.35)return original;}return f.evidence.score>=b.evidence.score?f:b;});
  const next=chosen.map(c=>({...c.point}));let evidence=chosen.map(c=>({...c.evidence,point:{...c.point}})),rejected=0;
  // Correct affected segments only; never substitute a fitted shape.
  for(let retry=0;retry<3;retry++){const hits=crossings(next);if(!hits.length)break;const indices=new Set(hits.flatMap(([a,b])=>[a,(a+1)%points.length,b,(b+1)%points.length]));for(const i of indices){next[i]={...points[i]};evidence[i]={...investigate(atlas,next[i],localTangent(points,i,orientation),anchors[i],options.searchBand,options.minimumSignal),rejected:true,reason:'Candidate movement rejected: it crossed another perimeter segment'};rejected++;}}
  // Recalculate direction and evidence after neighbouring positions change.
  const finalOrientation=signedArea(next)>=0?1:-1;
  evidence=evidence.map((old,i)=>{const updated=investigate(atlas,next[i],localTangent(next,i,finalOrientation),anchors[i],options.searchBand,options.minimumSignal);return {...updated,displacement:distance(points[i],next[i]),rejected:old.rejected,reason:old.rejected?old.reason:updated.reason};});
  // Weak sections keep observed geometry. Never fabricate a straight outline.
  for(let i=0;i<evidence.length;i++)if(!evidence[i].reliable){const before=(i+evidence.length-1)%evidence.length,after=(i+1)%evidence.length;if(evidence[before].reliable&&evidence[after].reliable&&distance(next[before],next[after])<=options.maximumUnresolvedLength)evidence[i].reason='Short gap bounded by measured evidence; geometry retained, not declared detected';evidence[i].inferred=true;}
  const movements=points.map((p,i)=>distance(p,next[i])),mean=movements.reduce((a,b)=>a+b,0)/Math.max(1,points.length),maximum=Math.max(0,...movements),validation=validate(next,evidence,atlas.width,atlas.height,true,options);
  const record:RefinementPass={index:pass+1,band,meanMovement:mean,maximumMovement:maximum,supportedFraction:validation.supportedFraction,inferredFraction:validation.inferredFraction,unresolvedLength:validation.longestUnresolved,rejected,points:next,evidence,elapsedMs:performance.now()-start};passes.push(record);points=next;
  progress({stage:'Local boundary tightening',pass:pass+1,passes:options.passes,movement:mean});
  if(pass>=3&&band<=1.5&&maximum<=options.stability)break;
 }
 return passes;
}
