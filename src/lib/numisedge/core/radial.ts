import type { RadialCandidate, RadialProfile, Raster, Parameters } from './types';
import { luminance } from './image-data';
export function radialProfiles(image:Raster,p:Parameters):RadialProfile[] {
 const {width:w,height:h}=image,luma=luminance(image),cx=Number(p.centreX)*w,cy=Number(p.centreY)*h,n=Number(p.directions),min=Math.floor(Number(p.minimumRadius)*Math.min(w,h)),max=Math.ceil(Number(p.maximumRadius)*Math.min(w,h));
 const at=(x:number,y:number)=>{const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy;if(ix<0||iy<0||ix+1>=w||iy+1>=h)return NaN;return luma[iy*w+ix]*(1-fx)*(1-fy)+luma[iy*w+ix+1]*fx*(1-fy)+luma[(iy+1)*w+ix]*(1-fx)*fy+luma[(iy+1)*w+ix+1]*fx*fy;};
 const profiles:RadialProfile[]=[];
 for(let a=0;a<n;a++){const angle=a*2*Math.PI/n,dx=Math.cos(angle),dy=Math.sin(angle),intensities:number[]=[];
  for(let r=0;r<=max+12;r++){const v=at(cx+dx*r-.5,cy+dy*r-.5);if(!Number.isFinite(v))break;intensities.push(v);}
  const candidates:RadialCandidate[]=[];
  for(let r=Math.max(3,min);r<=Math.min(max,intensities.length-13);r++){
   const before=(intensities[r-3]+intensities[r-2])/2,after=(intensities[r+2]+intensities[r+3])/2,outer=(intensities[r+9]+intensities[r+11])/2;
   const gradient=Math.abs(after-before),highlight=Math.max(0,intensities[r-1]-before,intensities[r]-after),shadow=Math.max(0,outer-after);
   // Penalise a brightening edge emerging FROM a dark trough (likely cast-shadow recovery).
   const recovery=after>before?Math.max(0,after-Math.min(...intensities.slice(r-6<0?0:r-6,r))):0;
   const score=(gradient*Number(p.gradientSensitivity)+highlight*Number(p.highlightSensitivity)+Math.min(shadow,gradient)*Number(p.shadowSensitivity)-recovery*.8)/255;
   if(gradient>=Number(p.minimumEvidence)&&score>0)candidates.push({radius:r,score,gradient,highlight,shadow});
  }
  candidates.sort((a,b)=>b.score-a.score);const separated:RadialCandidate[]=[];for(const c of candidates)if(separated.every(s=>Math.abs(s.radius-c.radius)>3)){separated.push(c);if(separated.length===6)break;}
  profiles.push({angle,intensities,candidates:separated,selectedRadius:null,confidence:0});
 }return profiles;
}
/** Cyclic candidate dynamic programming; continuity penalises jumps, never forces a radius. */
export function selectRadial(profiles:RadialProfile[],p:Parameters,scale:number):boolean {
 const missing=profiles.map((v,i)=>v.candidates.length? -1:i).filter(i=>i>=0),maxMissing=Number(p.maxInterpolation),n=profiles.length;
 if(missing.length===n)return false;
 for(const i of missing){let previous=1,next=1;while(previous<=n&&!profiles[(i-previous+n)%n].candidates.length)previous++;while(next<=n&&!profiles[(i+next)%n].candidates.length)next++;
  if(previous+next-1>maxMissing)return false;
  const a=profiles[(i-previous+n)%n].candidates[0],b=profiles[(i+next)%n].candidates[0];profiles[i].candidates=[{radius:(a.radius*next+b.radius*previous)/(previous+next),score:0,gradient:0,highlight:0,shadow:0}];
 }
 const penalty=(a:number,b:number)=>Number(p.continuity)*Math.abs(a-b)/scale;let best=-Infinity,path:number[]=[];
 for(let first=0;first<profiles[0].candidates.length;first++){
  let scores=profiles[0].candidates.map((c,i)=>i===first?c.score:-Infinity);const parents:number[][]=[];
  for(let i=1;i<n;i++){const next:number[]=[],parent:number[]=[];for(const c of profiles[i].candidates){let value=-Infinity,from=0;for(let j=0;j<scores.length;j++){const v=scores[j]+c.score-penalty(c.radius,profiles[i-1].candidates[j].radius);if(v>value){value=v;from=j;}}next.push(value);parent.push(from);}parents[i]=parent;scores=next;}
  for(let last=0;last<scores.length;last++){const value=scores[last]-penalty(profiles[n-1].candidates[last].radius,profiles[0].candidates[first].radius);if(value>best){best=value;const selected=new Array<number>(n);selected[n-1]=last;for(let i=n-1;i>0;i--)selected[i-1]=parents[i][selected[i]];path=selected;}}
 }
 if(!path.length)return false;for(let i=0;i<n;i++){const c=profiles[i].candidates[path[i]];profiles[i].selectedRadius=c.radius;profiles[i].confidence=missing.includes(i)?0:Math.min(1,c.score);}
 return true;
}
