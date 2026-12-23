import { createRimEvidence } from '@/lib/pixelhoover/rimEvidence';
import { fitSevenFoldModel, median, RIM_SAMPLES } from '@/lib/pixelhoover/sevenFoldModel';
import type { Point, RawImageBuffer } from '@/lib/pixelhoover/removeCoinBackground';
export interface SymmetricFence { originalPolygon:Point[]; originalCentroid:Point; support:number }
/** Optional, evidence-gated recovery around the existing detector. No denomination,
 * side, AI, circular replacement, or image synthesis is involved. */
export function recoverSevenFoldRim(image:RawImageBuffer,seed:readonly Point[],centroid:Point):SymmetricFence|undefined {
 if(seed.length<60||!Number.isFinite(centroid.x)||!Number.isFinite(centroid.y)||seed.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)))return;
 const evidence=createRimEvidence(image),sx=evidence.scaleX,sy=evidence.scaleY;
 const base={x:centroid.x/sx,y:centroid.y/sy},radius=median(seed.map(p=>Math.hypot(p.x/sx-base.x,p.y/sy-base.y)));
 if(radius<18||radius>Math.min(evidence.width,evidence.height)*.47)return;
 const score=(c:Point,r:number,i:number)=>evidence.score(c,r,i*Math.PI*2/RIM_SAMPLES);
 let best:{center:Point;guide:Float32Array;quality:number;support:number}|undefined;
 // Correct a biased provisional centre before comparing the seven sectors.
 for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
  const center={x:base.x+dx*radius*.025,y:base.y+dy*radius*.025},radii=new Float32Array(RIM_SAMPLES),scores=new Float32Array(RIM_SAMPLES);
  for(let i=0;i<RIM_SAMPLES;i++)for(let r=radius*.78;r<=radius*1.30;r+=1){const s=score(center,r,i);if(s>scores[i]){scores[i]=s;radii[i]=r;}}
  const model=fitSevenFoldModel(radii,scores,radius);if(!model)continue;
  const quality=model.support-model.residual*3;
  if(!best||quality>best.quality)best={center,guide:model.guide,quality,support:model.support};
 }
 if(!best)return;
 const observed=new Float32Array(RIM_SAMPLES),valid=new Uint8Array(RIM_SAMPLES),window=Math.max(1.5,radius*.025);
 for(let i=0;i<RIM_SAMPLES;i++){
  let top=7;
  for(let r=best.guide[i]-window;r<=best.guide[i]+window;r+=.5){const s=score(best.center,r,i);if(s>top){top=s;observed[i]=r;valid[i]=1;}}
 }
 // Only small gaps between independently observed rim pixels can be bridged.
 if(valid.reduce((n,v)=>n+v,0)<RIM_SAMPLES*.92)return;
 for(let i=0;i<RIM_SAMPLES;i++)if(!valid[i]){
  let left=1,right=1;while(left<=10&&!valid[(i-left+RIM_SAMPLES)%RIM_SAMPLES])left++;while(right<=10&&!valid[(i+right)%RIM_SAMPLES])right++;
  if(left+right>11)return;
  observed[i]=(observed[(i-left+RIM_SAMPLES)%RIM_SAMPLES]*right+observed[(i+right)%RIM_SAMPLES]*left)/(left+right);
 }
 const originalPolygon=Array.from(observed,(r,i)=>{
  // Sub-pixel median suppresses texture jitter while keeping the seven corners.
  const rr=median([observed[(i-1+RIM_SAMPLES)%RIM_SAMPLES],r,observed[(i+1)%RIM_SAMPLES]]),a=i*Math.PI*2/RIM_SAMPLES;
  return {x:(best.center.x+Math.cos(a)*rr)*sx,y:(best.center.y+Math.sin(a)*rr)*sy};
 });
 return {originalPolygon,originalCentroid:{x:best.center.x*sx,y:best.center.y*sy},support:best.support};
}
