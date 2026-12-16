import type { BoundaryEvidence, PerimeterValidation, TighteningOptions, TracePoint } from '@/lib/tracepath/types';
export const distance=(a:TracePoint,b:TracePoint)=>Math.hypot(a.x-b.x,a.y-b.y);
export function signedArea(points:TracePoint[]):number {let area=0;for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];area+=a.x*b.y-b.x*a.y;}return area/2;}
export function tangent(points:TracePoint[],i:number):TracePoint {const a=points[(i+points.length-1)%points.length],b=points[(i+1)%points.length],d=distance(a,b)||1,sign=signedAreaSign(points);return {x:(b.x-a.x)/d*sign,y:(b.y-a.y)/d*sign};}
// Cache-free local tangent helper: callers compute orientation once per pass.
export function localTangent(points:TracePoint[],i:number,orientation:number):TracePoint {const a=points[(i+points.length-1)%points.length],b=points[(i+1)%points.length],d=distance(a,b)||1;return {x:(b.x-a.x)/d*orientation,y:(b.y-a.y)/d*orientation};}
function signedAreaSign(points:TracePoint[]){return signedArea(points)>=0?1:-1;}
export function densify(points:TracePoint[],spacing=1.5):TracePoint[] {const out:TracePoint[]=[];for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length],d=distance(a,b);if(d<.05)continue;const n=Math.max(1,Math.ceil(d/spacing));for(let j=0;j<n;j++)out.push({x:a.x+(b.x-a.x)*j/n,y:a.y+(b.y-a.y)*j/n});}return out;}
const cross=(a:TracePoint,b:TracePoint,c:TracePoint)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
const between=(a:TracePoint,b:TracePoint,p:TracePoint)=>p.x>=Math.min(a.x,b.x)-1e-8&&p.x<=Math.max(a.x,b.x)+1e-8&&p.y>=Math.min(a.y,b.y)-1e-8&&p.y<=Math.max(a.y,b.y)+1e-8;
function intersects(a:TracePoint,b:TracePoint,c:TracePoint,d:TracePoint){const x=cross(a,b,c),y=cross(a,b,d),z=cross(c,d,a),v=cross(c,d,b);return (x*y<0&&z*v<0)||Math.abs(x)<1e-8&&between(a,b,c)||Math.abs(y)<1e-8&&between(a,b,d)||Math.abs(z)<1e-8&&between(c,d,a)||Math.abs(v)<1e-8&&between(c,d,b);}
export function crossings(points:TracePoint[]):[number,number][] {
 const cells=new Map<string,number[]>(),seen=new Set<string>(),out:[number,number][]=[],cell=16,n=points.length;
 for(let i=0;i<n;i++){const a=points[i],b=points[(i+1)%n];for(let y=Math.floor(Math.min(a.y,b.y)/cell);y<=Math.floor(Math.max(a.y,b.y)/cell);y++)for(let x=Math.floor(Math.min(a.x,b.x)/cell);x<=Math.floor(Math.max(a.x,b.x)/cell);x++){const key=x+':'+y,list=cells.get(key)??[];for(const j of list){if(Math.abs(i-j)<=1||Math.abs(i-j)===n-1)continue;const pair=j+':'+i;if(seen.has(pair))continue;seen.add(pair);if(intersects(a,b,points[j],points[(j+1)%n]))out.push([j,i]);}list.push(i);cells.set(key,list);}}
 return out;
}
export function validate(points:TracePoint[],evidence:BoundaryEvidence[],width:number,height:number,closed:boolean,options:TighteningOptions):PerimeterValidation {
 const reasons:string[]=[],hits=crossings(points);let perimeter=0,supported=0,inferred=0,longest=0,run=0;
 const supportedEdge=(i:number)=>!!evidence[i]?.reliable&&!evidence[i].inferred&&!!evidence[(i+1)%points.length]?.reliable&&!evidence[(i+1)%points.length].inferred;
 for(let i=0;i<points.length*2;i++){const j=i%points.length,len=distance(points[j],points[(j+1)%points.length]);if(i<points.length){perimeter+=len;if(supportedEdge(j))supported+=len;else inferred+=len;}run=supportedEdge(j)?0:run+len;longest=Math.max(longest,Math.min(perimeter||Infinity,run));}
 const area=Math.abs(signedArea(points)),withinFrame=points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=1&&p.y>=1&&p.x<width-2&&p.y<height-2),fraction=supported/Math.max(1,perimeter);
 if(!closed)reasons.push('Initial tracing did not return to the rim start; an open path is not a mask.');
 if(hits.length)reasons.push('Non-adjacent perimeter segments intersect or touch.');
 if(!withinFrame)reasons.push('Boundary is outside the safely observable photograph area.');
 if(points.length<12||area<64)reasons.push('Too little perimeter or enclosed area to validate.');
 if(fraction<options.minimumSupport)reasons.push('Insufficient measured boundary support: '+(fraction*100).toFixed(1)+'%.');
 if(longest>options.maximumUnresolvedLength)reasons.push('An unresolved boundary section spans '+longest.toFixed(1)+' processing pixels.');
 return {closed,simple:hits.length===0,withinFrame,area,perimeter,supportedFraction:fraction,inferredFraction:inferred/Math.max(1,perimeter),longestUnresolved:longest,intersections:hits,approved:reasons.length===0,reasons};
}
