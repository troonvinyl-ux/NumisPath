import type { BoundaryEvidence, TracePoint, TraceRaster } from '@/lib/tracepath/types';
export interface Representation { id:string; label:string; values:Float32Array; family:string }
export interface EvidenceAtlas { width:number;height:number;maps:Representation[];gx:Float32Array;gy:Float32Array;magnitude:Float32Array }
export function makeEvidence(image:TraceRaster):EvidenceAtlas {
 const n=image.width*image.height,gray=new Float32Array(n),red=new Float32Array(n),green=new Float32Array(n),blue=new Float32Array(n),saturation=new Float32Array(n),inverted=new Float32Array(n),contrast=new Float32Array(n),hist=new Uint32Array(256);
 for(let i=0;i<n;i++){const r=image.data[4*i],g=image.data[4*i+1],b=image.data[4*i+2],max=Math.max(r,g,b),min=Math.min(r,g,b);gray[i]=.2126*r+.7152*g+.0722*b;red[i]=r;green[i]=g;blue[i]=b;saturation[i]=max?255*(max-min)/max:0;inverted[i]=255-gray[i];hist[Math.round(gray[i])]++;}
 let sum=0,lo=0,hi=255;for(let i=0;i<256;i++){sum+=hist[i];if(sum<n*.02)lo=i;if(sum<n*.98)hi=i;}
 const gx=new Float32Array(n),gy=new Float32Array(n),magnitude=new Float32Array(n),w=image.width;
 for(let i=0;i<n;i++)contrast[i]=Math.max(0,Math.min(255,255*(gray[i]-lo)/Math.max(1,hi-lo)));
 for(let y=1;y<image.height-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x;gx[i]=(gray[i-w+1]+2*gray[i+1]+gray[i+w+1]-gray[i-w-1]-2*gray[i-1]-gray[i+w-1])/8;gy[i]=(gray[i+w-1]+2*gray[i+w]+gray[i+w+1]-gray[i-w-1]-2*gray[i-w]-gray[i-w+1])/8;magnitude[i]=Math.hypot(gx[i],gy[i]);}
 return {width:w,height:image.height,gx,gy,magnitude,maps:[{id:'gray',label:'Grayscale',values:gray,family:'luminance'},{id:'inverted',label:'Inverted grayscale (correlated evidence)',values:inverted,family:'luminance'},{id:'contrast',label:'Percentile contrast stretch',values:contrast,family:'luminance'},{id:'red',label:'Red channel',values:red,family:'colour'},{id:'green',label:'Green channel',values:green,family:'colour'},{id:'blue',label:'Blue channel',values:blue,family:'colour'},{id:'saturation',label:'Saturation',values:saturation,family:'saturation'}]};
}
export function sample(atlas:EvidenceAtlas,values:Float32Array,p:TracePoint):number|null {
 if(p.x<0||p.y<0||p.x>=atlas.width-1||p.y>=atlas.height-1)return null;
 const x=Math.floor(p.x),y=Math.floor(p.y),fx=p.x-x,fy=p.y-y,i=y*atlas.width+x;
 return (values[i]*(1-fx)+values[i+1]*fx)*(1-fy)+(values[i+atlas.width]*(1-fx)+values[i+atlas.width+1]*fx)*fy;
}
export function investigate(atlas:EvidenceAtlas,p:TracePoint,tangent:TracePoint,anchor:TracePoint,band:number,minimumSignal:number):BoundaryEvidence {
 const normal={x:-tangent.y,y:tangent.x},at=(base:TracePoint,d:number,t=0)=>({x:base.x+normal.x*d+tangent.x*t,y:base.y+normal.y*d+tangent.y*t});
 let best=-Infinity,strength=0,confidence=0,representation='none',credible=false;
 for(const map of atlas.maps){
  const probes=[-.75,-1.5,-3, .75,1.5,3].map(d=>sample(atlas,map.values,at(p,d)));if(probes.some(v=>v===null))continue;
  const v=probes as number[],inside=(v[3]+v[4])/2,outside=(v[0]+v[1])/2,delta=inside-outside;
  const noise=(Math.abs(v[0]-v[2])+Math.abs(v[3]-v[5]))/2;
  const spread=[-1.5,1.5].map(t=>{const a=sample(atlas,map.values,at(p,-2,t)),b=sample(atlas,map.values,at(p,2,t));return a===null||b===null?0:Math.abs(a-outside)+Math.abs(b-inside);});
  const signal=Math.abs(delta)/(3+noise*.45+(spread[0]+spread[1])*.15);
  const outsideAnchor=sample(atlas,map.values,at(anchor,-(band+3))),insideAnchor=sample(atlas,map.values,at(anchor,band+3));
  const exteriorPenalty=outsideAnchor===null?0:Math.abs(outside-outsideAnchor)/Math.max(12,Math.abs(delta));
  const ordering=insideAnchor===null||outsideAnchor===null?true:(insideAnchor-outsideAnchor)*delta>=0;
  const near=Math.abs(v[3]-v[0]),wide=Math.abs(v[5]-v[2]),ridgePenalty=Math.max(0,near-wide)/Math.max(8,near);
  const score=Math.log1p(signal)+Math.min(1,Math.abs(delta)/50)*.35-Math.min(2,exteriorPenalty)*.4-ridgePenalty*.8-(ordering?0:.9);
  // Correlated luminance maps are alternatives, never counted as extra votes.
  if(score>best){best=score;strength=Math.abs(delta);confidence=Math.min(1,signal/(minimumSignal*2));representation=map.id;credible=signal>=minimumSignal&&Math.abs(delta)>=6&&ordering&&ridgePenalty<.55;}
 }
 const gx=sample(atlas,atlas.gx,p)??0,gy=sample(atlas,atlas.gy,p)??0,mag=Math.hypot(gx,gy),alignment=mag?Math.abs(gx*normal.x+gy*normal.y)/mag:0;
 if(representation==='gray'||representation==='contrast'||representation==='inverted')best-=Math.max(0,.5-alignment)*.3;
 return {point:{...p},strength,confidence,score:Number.isFinite(best)?best:-10,reliable:credible,representation,displacement:0,inferred:false,rejected:false,reason:credible?'Locally coherent interior/exterior transition':'Weak, textured, ridge-like or inconsistent side evidence'};
}
