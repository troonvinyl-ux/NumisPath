import type { DiagnosticImage, Parameters, Raster } from './types';

export const ANALYSIS_MODES=['grayscale','red channel','green channel','blue channel','saturation map','chroma map','saturation boost'] as const;
export const ANALYSIS_TONES=['none','contrast stretch','posterize','stretch then posterize'] as const;
export interface AnalysisImage { values:Uint8Array; description:string; diagnostic:DiagnosticImage }

/** Only an analysis raster. The original photograph never enters a recolouring
 * pipeline: all rendered foreground RGB comes from the original source.
 * Order: optional colour/saturation treatment -> 8-bit plane -> tone -> invert.
 */
export function analysisImage(image:Raster,p:Parameters,standard:'601'|'709'):AnalysisImage {
 const mode=String(p.analysisMode??'grayscale'),tone=String(p.analysisTone??'none'),inverted=p.analysisInvert==='on';
 const levels=Number(p.posterizeLevels??8),size=image.width*image.height,values=new Uint8Array(size);
 const weights=standard==='601'?[.299,.587,.114]:[.2126,.7152,.0722];
 for(let i=0;i<size;i++){
  const j=i*4,r=image.data[j],g=image.data[j+1],b=image.data[j+2],high=Math.max(r,g,b),low=Math.min(r,g,b),delta=high-low;
  let v:number;
  switch(mode){
   case 'red channel': v=r;break;
   case 'green channel': v=g;break;
   case 'blue channel': v=b;break;
   case 'saturation map': v=high?255*delta/high:0;break;
   case 'chroma map': v=delta;break;
   case 'saturation boost': {
    // Increase HSV saturation by 2.5×, holding the hue and value fixed.
    // Only the resulting luminance is passed to the detector.
    const s=high?Math.min(1,2.5*delta/high):0,newDelta=high*s;
    const gain=delta?newDelta/delta:0;
    v=weights[0]*(high-(high-r)*gain)+weights[1]*(high-(high-g)*gain)+weights[2]*(high-(high-b)*gain);
    break;
   }
   default:{const luminance=weights[0]*r+weights[1]*g+weights[2]*b;v=standard==='709'?Math.fround(luminance):luminance;}
  }
  values[i]=Math.min(255,Math.max(0,Math.round(v)));
 }
 let stretchInfo='';
 if(tone==='contrast stretch'||tone==='stretch then posterize'){
  const hist=new Uint32Array(256);for(const v of values)hist[v]++;
  const percentile=(fraction:number)=>{let count=0;for(let i=0;i<256;i++){count+=hist[i];if(count>=size*fraction)return i;}return 255;};
  const low=percentile(.02),high=percentile(.98);
  // A nearly uniform frame has no useful contrast evidence. Do not magnify
  // quantisation/noise into an invented high-contrast subject.
  if(high-low>=8){for(let i=0;i<size;i++)values[i]=Math.round(Math.min(255,Math.max(0,(values[i]-low)*255/(high-low))));stretchInfo=` (${low}–${high} stretched to 0–255)`;}
  else stretchInfo=' (skipped: percentile range < 8 levels)';
 }
 if(tone==='posterize'||tone==='stretch then posterize'){
  for(let i=0;i<size;i++)values[i]=Math.round(Math.round(values[i]*(levels-1)/255)*255/(levels-1));
 }
 if(inverted)for(let i=0;i<size;i++)values[i]=255-values[i];
 const description=mode+(tone==='none'?'':' · '+tone+(tone.includes('posterize')?' ('+levels+' levels)':'')+stretchInfo)+(inverted?' · inverted':'');
 const data=new Uint8ClampedArray(image.data.length);
 for(let i=0;i<size;i++){const v=values[i],j=i*4;data[j]=data[j+1]=data[j+2]=v;data[j+3]=255;}
 return {values,description,diagnostic:{width:image.width,height:image.height,data,id:'analysis-input',label:'Analysis only — '+description}};
}
