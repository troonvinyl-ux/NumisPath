/** Independent, incremental rim follower. No segmentation, mask, object shape,
 * circle centre, seed classifier, prior algorithm, or whole-image contour map. */
export interface TracePoint { x:number;y:number }
export interface TraceRaster { width:number;height:number;data:Uint8ClampedArray }
export interface TraceOptions { step:number;minimumContrast:number;maxGap:number }
export interface TraceCandidate extends TracePoint { contrast:number;score:number;angle:number;distance:number }
export interface TraceNode extends TracePoint { contrast:number;bridged:boolean }
export type TraceStatus='following'|'returned'|'lost'|'looped'|'frame'|'limit';
export interface TraceState {
 nodes:TraceNode[];heading:number;polarity:number;candidates:TraceCandidate[];
 length:number;gapCount:number;status:TraceStatus;reason:string;lastContrast:number;
 start:TracePoint;clicked:TracePoint;guide:TracePoint;
}
const radians=(deg:number)=>deg*Math.PI/180;
const distance=(a:TracePoint,b:TracePoint)=>Math.hypot(a.x-b.x,a.y-b.y);
const wraps=(angle:number)=>Math.atan2(Math.sin(angle),Math.cos(angle));
const vec=(p:TracePoint,angle:number,d:number):TracePoint=>({x:p.x+Math.cos(angle)*d,y:p.y+Math.sin(angle)*d});
const angleTo=(a:TracePoint,b:TracePoint)=>Math.atan2(b.y-a.y,b.x-a.x);
export const DEFAULT_TRACE_OPTIONS:TraceOptions={step:2.5,minimumContrast:10,maxGap:6};
export const FENCE_TRACE_VERSION='0.1.0';
export class FenceFollower {
 private readonly gray:Float32Array;
 private nodes:TraceNode[]=[];
 private heading=0;
 private polarity=0;
 private candidates:TraceCandidate[]=[];
 private length=0;
 private gapCount=0;
 private status:TraceStatus='following';
 private reason='Following the local edge';
 private clicked:TracePoint;
 private guide:TracePoint;
 private start:TracePoint;
 private lastContrast=0;
 private readonly width:number;
 private readonly height:number;
 private readonly options:TraceOptions;
 constructor(image:TraceRaster,clicked:TracePoint,guide:TracePoint,options:TraceOptions){
  this.width=image.width;this.height=image.height;this.options={...options};
  this.clicked={...clicked};this.guide={...guide};this.start={...clicked};
  if(distance(clicked,guide)<4)throw new Error('Choose the second point at least 4 processing pixels along the rim.');
  if(!Number.isFinite(options.step)||options.step<1||options.step>6||!Number.isFinite(options.minimumContrast)||options.minimumContrast<1||options.minimumContrast>100||!Number.isFinite(options.maxGap)||options.maxGap<0||options.maxGap>16)throw new Error('Invalid tracer settings.');
  if(image.data.length!==this.width*this.height*4)throw new Error('Invalid source raster.');
  this.gray=new Float32Array(this.width*this.height);
  for(let i=0;i<this.gray.length;i++)this.gray[i]=.2126*image.data[i*4]+.7152*image.data[i*4+1]+.0722*image.data[i*4+2];
  this.heading=angleTo(clicked,guide);
  // Snap across the narrow normal to the strongest nearby edge. Never search
  // a full circle, entire row, or image here; report the actual snapped point.
  let best=-Infinity,snapped=clicked,contrast=0,sign=0;
  const searchRadius=6;
  for(let shift=-searchRadius;shift<=searchRadius;shift+=.5){
   const p=vec(clicked,this.heading+Math.PI/2,shift),e=this.edge(p,this.heading);
   if(!e)continue;
   const score=e.strength-Math.abs(shift)*1.4;
   if(score>best){best=score;snapped=p;contrast=e.strength;sign=e.sign;}
  }
  this.start={...snapped};this.polarity=sign;this.lastContrast=contrast;
  this.nodes.push({...snapped,contrast,bridged:false});
  if(contrast<options.minimumContrast||!sign){this.status='lost';this.reason='No sufficiently strong edge within 6 pixels of your starting tap. Reposition the starting point.';}
 }
 private sample(x:number,y:number):number|null {
  if(x<0||y<0||x>=this.width-1||y>=this.height-1)return null;
  const X=Math.floor(x),Y=Math.floor(y),fx=x-X,fy=y-Y,i=Y*this.width+X;
  return (this.gray[i]*(1-fx)+this.gray[i+1]*fx)*(1-fy)+(this.gray[i+this.width]*(1-fx)+this.gray[i+this.width+1]*fx)*fy;
 }
 /** Local cross-section: near and farther samples on each side of the
  * candidate tangent, preserving the side order established at the start. */
 private edge(p:TracePoint,heading:number):{strength:number;sign:number}|null {
  const n=heading+Math.PI/2,values:number[]=[];
  for(const offset of [-4,-2.5,-1.4,-.6,.6,1.4,2.5,4]){
   const q=vec(p,n,offset),v=this.sample(q.x,q.y);if(v===null)return null;values.push(v);
  }
  const near=(values[4]+values[5]-values[2]-values[3])/2;
  const wide=(values[6]+values[7]-values[0]-values[1])/2;
  const sign=Math.sign(near||wide),coherent=Math.sign(wide)===sign?1:0;
  // Strong narrow ridge is primary; broad contrast corroborates it only
  // where the side ordering agrees.
  return {strength:.8*Math.abs(near)+.2*Math.min(120,Math.abs(wide))*coherent,sign};
 }
 private search(p:TracePoint,lengths:number[]):TraceCandidate[]{
  const candidates:TraceCandidate[]=[];
  for(const len of lengths)for(let degrees=-105;degrees<=105;degrees+=15){
   const angle=this.heading+radians(degrees),q=vec(p,angle,len),e=this.edge(q,angle);
   if(!e)continue;
   const consistent=e.sign===this.polarity;
   const contrast=consistent?e.strength:e.strength*.12;
   const ahead=vec(q,angle,Math.min(1.5,len*.65)),next=this.edge(ahead,angle);
   const lookahead=next&&next.sign===this.polarity?Math.min(40,next.strength)*.10:0;
   // Curvature is allowed (including corners); preferring the current
   // tangent slightly prevents jitter on relief. No distant pixels vote.
   const score=contrast+lookahead-Math.abs(degrees)*.085-Math.max(0,this.options.step-len)*.8-Math.max(0,len-this.options.step)*1.8;
   candidates.push({...q,contrast,score,angle,distance:len});
  }
  return candidates.sort((a,b)=>b.score-a.score);
 }
 advance():TraceState {
  if(this.status!=='following')return this.snapshot();
  const p=this.nodes[this.nodes.length-1],step=this.options.step,min=this.options.minimumContrast;
  this.candidates=this.search(p,[step,step*.65]);
  let chosen=this.candidates.find(c=>c.contrast>=min);
  let bridged=false;
  if(!chosen&&this.options.maxGap>0){
   // Only jump if an actual qualifying edge is found at the far end.
   // No guessed continuation when the gap has no evidence.
   const lengths:number[]=[];for(let len=step+1;len<=step+this.options.maxGap;len+=1)lengths.push(len);
   const alternatives=this.search(p,lengths);
   this.candidates=[...this.candidates,...alternatives];
   chosen=alternatives.find(c=>c.contrast>=min);bridged=!!chosen;
  }
  if(!chosen){
   const frame=p.x<7||p.y<7||p.x>this.width-8||p.y>this.height-8;
   this.status=frame?'frame':'lost';this.reason=frame?'The edge approaches the photograph perimeter.':'No supported edge immediately ahead. The trace stopped; no outline was invented.';
   return this.snapshot();
  }
  const q:TraceNode={x:chosen.x,y:chosen.y,contrast:chosen.contrast,bridged};
  const gap=distance(q,this.start),returnHeading=Math.abs(wraps(chosen.angle-angleTo(this.start,this.guide)));
  this.nodes.push(q);this.length+=distance(p,q);this.lastContrast=q.contrast;if(bridged)this.gapCount++;
  // Record the observed endpoint, not a synthetic straight line to the start.
  if(this.nodes.length>18&&this.length>step*16&&gap<=Math.max(3,step*1.25)&&returnHeading<Math.PI*.65){this.status='returned';this.reason='The trace returned near its starting point. Inspect the rim; closure alone is not proof of accuracy.';}
  else {
   const previous=this.nodes.slice(0,Math.max(0,this.nodes.length-8));
   const revisited=previous.some(v=>distance(q,v)<Math.max(1.35,step*.62));
   if(revisited){this.status='looped';this.reason='The tracer revisited an earlier section before returning cleanly to the start.';}
   else if(this.nodes.length>Math.min(8000,Math.ceil(8*(this.width+this.height)/step))){this.status='limit';this.reason='Safety step limit reached. No closed fence is claimed.';}
  }
  // Tangent follows the observed local movement; no circle fit, global
  // regularisation, or retrospective smoothing of the recorded path.
  this.heading=chosen.angle;
  return this.snapshot();
 }
 snapshot():TraceState{
  return {nodes:this.nodes.slice(),heading:this.heading,polarity:this.polarity,candidates:this.candidates.slice(),length:this.length,gapCount:this.gapCount,status:this.status,reason:this.reason,start:{...this.start},clicked:{...this.clicked},guide:{...this.guide},lastContrast:this.lastContrast};
 }
}
/** Independent ground-truth boundary sampling for synthetic controls ONLY.
 * Never called inside FenceFollower, and never used to select trace steps. */
export function knownBoundary(truth:Uint8Array,w:number,h:number):TracePoint[]{
 const out:TracePoint[]=[];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(truth[y*w+x]){
  const i=y*w+x;if(!x||!truth[i-1])out.push({x:x-.5,y});
  if(x===w-1||!truth[i+1])out.push({x:x+.5,y});
  if(!y||!truth[i-w])out.push({x,y:y-.5});
  if(y===h-1||!truth[i+w])out.push({x,y:y+.5});
 }return out;
}
const pointSegment=(p:TracePoint,a:TracePoint,b:TracePoint)=>{
 const dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/Math.max(1e-9,dx*dx+dy*dy)));
 return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);
};
export function measureTrace(nodes:TraceNode[],expected:TracePoint[],tolerance=2){
 if(nodes.length<2||!expected.length)return null;
 let near=0,coverage=0,average=0,worst=0,samples=0;
 // Score sampled segments, not only their endpoints. The expected boundary
 // is independent from the algorithm and only available for synthetic cases.
 for(let i=1;i<nodes.length;i++){
  const a=nodes[i-1],b=nodes[i],n=Math.max(1,Math.ceil(distance(a,b)));
  for(let s=0;s<n;s++){const p={x:a.x+(b.x-a.x)*s/n,y:a.y+(b.y-a.y)*s/n};let d=Infinity;for(const e of expected)d=Math.min(d,distance(p,e));near+=Number(d<=tolerance);average+=d;worst=Math.max(worst,d);samples++;}
 }
 for(const e of expected){let d=Infinity;for(let i=1;i<nodes.length;i++)d=Math.min(d,pointSegment(e,nodes[i-1],nodes[i]));coverage+=Number(d<=tolerance);}
 return {precision:near/Math.max(1,samples),coverage:coverage/expected.length,meanError:average/Math.max(1,samples),maxError:worst,tolerance};
}
