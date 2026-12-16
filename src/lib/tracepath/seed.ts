import { FenceFollower } from '@/pages/studio/fence-engine';
import { investigate, sample } from '@/lib/tracepath/evidence';
import type { EvidenceAtlas } from '@/lib/tracepath/evidence';
import type { TraceOptions, TraceState } from '@/pages/studio/fence-engine';
import type { TracePoint, TraceRaster } from '@/lib/tracepath/types';
import { crossings, distance, signedArea } from '@/lib/tracepath/geometry';
interface Seed { start:TracePoint;guide:TracePoint;score:number;representation:string }
function analyticalRaster(image:TraceRaster,atlas:EvidenceAtlas,id:string):TraceRaster {const values=atlas.maps.find(m=>m.id===id)!.values,data=new Uint8ClampedArray(image.data.length);for(let i=0;i<values.length;i++)data.set([values[i],values[i],values[i],255],i*4);return {width:image.width,height:image.height,data};}
export function automaticSeeds(image:TraceRaster,atlas:EvidenceAtlas,options:TraceOptions):Seed[] {
 const seeds:Seed[]=[],w=image.width,h=image.height;
 // Inward probes select guide evidence only, never an object mask.
 for(const axis of ['horizontal','vertical'])for(const fraction of [.35,.5,.65])for(const sign of [-1,1]){
  const horizontal=axis==='horizontal',length=horizontal?w:h,begin=sign===1?6:length-7,point=(v:number)=>horizontal?{x:v,y:h*fraction}:{x:w*fraction,y:v};
  for(let k=2;k<length*.45;k+=1){const p=point(begin+sign*k),t=horizontal?{x:0,y:-sign}:{x:sign,y:0},e=investigate(atlas,p,t,p,6,2.2);if(!e.reliable)continue;
   const map=atlas.maps.find(m=>m.id===e.representation)!,outer=sample(atlas,map.values,point(begin)),near=sample(atlas,map.values,point(begin+sign*(k+5))),far=sample(atlas,map.values,point(begin+sign*(k+10)));
   if(outer===null||near===null||far===null||Math.abs(far-outer)<6||Math.abs(near-outer)<6)continue;
   const guide={x:p.x+t.x*10,y:p.y+t.y*10};if(guide.x<6||guide.y<6||guide.x>w-7||guide.y>h-7)continue;
   const scout=new FenceFollower(analyticalRaster(image,atlas,e.representation),p,guide,options);let state=scout.snapshot();for(let s=0;s<20&&state.status==='following';s++)state=scout.advance();
   if(state.nodes.length>=16&&state.status!=='looped'){seeds.push({start:p,guide,score:e.score+state.nodes.length*.02,representation:e.representation});break;}
  }
 }
 return seeds.sort((a,b)=>b.score-a.score).filter((s,i,list)=>list.slice(0,i).every(v=>Math.hypot(s.start.x-v.start.x,s.start.y-v.start.y)>8)).slice(0,3);
}
export function finishFollower(image:TraceRaster,start:TracePoint,guide:TracePoint,options:TraceOptions):TraceState {const follower=new FenceFollower(image,start,guide,options);let state=follower.snapshot();while(state.status==='following')state=follower.advance();return state;}
export function finishGuided(image:TraceRaster,start:TracePoint,guide:TracePoint,options:TraceOptions):TraceState {
 const forward=finishFollower(image,start,guide,options);if(forward.status==='returned')return forward;
 const reverse=finishFollower(image,start,{x:start.x*2-guide.x,y:start.y*2-guide.y},options);
 if(reverse.status==='returned')return {...reverse,reason:'Backward continuation closed after the forward trace stopped at '+forward.status+'. '+reverse.reason};
 const a=forward.nodes[forward.nodes.length-1],b=reverse.nodes[reverse.nodes.length-1];
 if(forward.nodes.length<12||reverse.nodes.length<12||distance(a,b)>Math.max(3,options.step*1.25))return {...forward,reason:forward.reason+' Backward continuation stopped at '+reverse.status+' and did not meet the forward endpoint.'};
 const backwards=reverse.nodes.slice().reverse().map((node,i)=>({...node,bridged:i>0?!!reverse.nodes[reverse.nodes.length-i]?.bridged:false})),nodes=[...backwards,...forward.nodes.slice(1)];
 if(crossings(nodes).length)return {...forward,reason:forward.reason+' Forward/backward reconciliation would create an intersecting perimeter; it was rejected.'};
 return {...forward,nodes,start:{x:nodes[0].x,y:nodes[0].y},guide:{x:nodes[1].x,y:nodes[1].y},length:forward.length+reverse.length,gapCount:forward.gapCount+reverse.gapCount,status:'returned',reason:'Independent forward and backward rim continuations met within '+distance(a,b).toFixed(2)+' px. The final join still requires local boundary validation.'};
}
function containsCentre(points:TracePoint[],w:number,h:number):boolean {let inside=false;for(let i=0,j=points.length-1;i<points.length;j=i++){const a=points[i],b=points[j];if((a.y>h/2)!==(b.y>h/2)&&w/2<(b.x-a.x)*(h/2-a.y)/(b.y-a.y)+a.x)inside=!inside;}return inside;}
export function chooseInitial(image:TraceRaster,atlas:EvidenceAtlas,options:TraceOptions):{trace:TraceState;attempts:number;representation:string} {
 const seeds=automaticSeeds(image,atlas,options);if(!seeds.length)throw new Error('Automatic rim seeding found no supported section. Use the two manual rim guide points.');
 const trials=seeds.map(s=>({trace:finishGuided(analyticalRaster(image,atlas,s.representation),s.start,s.guide,options),representation:s.representation}));
 const returned=trials.filter(({trace})=>trace.status==='returned'&&Math.abs(signedArea(trace.nodes))>image.width*image.height*.04&&containsCentre(trace.nodes,image.width,image.height));
 const selected=(returned.length?returned:trials).sort((a,b)=>Math.abs(signedArea(b.trace.nodes))-Math.abs(signedArea(a.trace.nodes)))[0];
 const trace=!returned.length&&selected.trace.status==='returned'?{...selected.trace,status:'lost' as const,reason:'Scouted closed perimeter did not enclose a substantial central object. Manual guide selection is required; no mask is approved.'}:selected.trace;
 return {trace,attempts:trials.length,representation:selected.representation};
}
