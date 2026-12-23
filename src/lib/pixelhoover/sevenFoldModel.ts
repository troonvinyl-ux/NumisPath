export const RIM_SAMPLES=504;
export const SECTOR_SAMPLES=RIM_SAMPLES/7;
export const median=(values:readonly number[]):number=>{const sorted=[...values].sort((a,b)=>a-b);return sorted[Math.floor(sorted.length/2)]??0;};
export interface SevenFoldModel { guide:Float32Array; support:number; residual:number }
/** Seven equal rotations, NOT opposite-ray/180-degree symmetry (invalid for a 50p).
 * Learn curved sides from observed radii, not a circular or straight-sided template. */
export function fitSevenFoldModel(radii:Float32Array,scores:Float32Array,radius:number):SevenFoldModel|undefined {
 if(radii.length!==RIM_SAMPLES||scores.length!==RIM_SAMPLES||radius<10)return;
 const phase=new Float32Array(SECTOR_SAMPLES);
 for(let p=0;p<SECTOR_SAMPLES;p++){
  const evidence:number[]=[];
  for(let k=0;k<7;k++){const i=p+k*SECTOR_SAMPLES;if(scores[i]>=7)evidence.push(radii[i]);}
  if(evidence.length<4)return;
  phase[p]=median(evidence);
 }
 const smooth=new Float32Array(SECTOR_SAMPLES);
 for(let p=0;p<SECTOR_SAMPLES;p++)smooth[p]=median([-2,-1,0,1,2].map(k=>phase[(p+k+SECTOR_SAMPLES)%SECTOR_SAMPLES]));
 const sorted=[...smooth].sort((a,b)=>a-b),span=sorted[Math.floor(sorted.length*.95)]-sorted[Math.floor(sorted.length*.05)];
 // A circle, random noise or a pronounced irregular flan is not a seven-sided coin.
 if(span<radius*.022||span>radius*.14)return;
 const guide=Float32Array.from({length:RIM_SAMPLES},(_,i)=>smooth[i%SECTOR_SAMPLES]),sectors=new Uint16Array(7),errors:number[]=[];
 for(let i=0;i<RIM_SAMPLES;i++)if(scores[i]>=7&&Math.abs(radii[i]-guide[i])<=Math.max(1.5,radius*.022)){
  sectors[Math.floor(i/SECTOR_SAMPLES)]++;errors.push(Math.abs(radii[i]-guide[i]));
 }
 const support=errors.length/RIM_SAMPLES;
 if(support<.74||[...sectors].filter(count=>count>=SECTOR_SAMPLES*.68).length<5)return;
 return {guide,support,residual:median(errors)/radius};
}
