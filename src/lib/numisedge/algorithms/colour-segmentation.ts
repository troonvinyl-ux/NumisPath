import type { Algorithm } from '../core/types';
import { lab, heat, binary } from '../core/image-data';
import { backgroundModel, nearest, sampleDiagnostic } from '../core/background';
export const colourSegmentation:Algorithm={id:'colour',version:'1.0.0',run(image,p){
 const colours=lab(image),model=backgroundModel(image,colours,Number(p.samplingArea)),difference=new Float32Array(image.width*image.height),mask=new Uint8Array(difference.length);
 const threshold=Number(p.colourThreshold),confidenceThreshold=Number(p.foregroundConfidence);let certainty=0;
 for(let i=0;i<mask.length;i++){const d=nearest(colours,i,model.centres);difference[i]=d;mask[i]=d>threshold&&d/(d+threshold)>=confidenceThreshold?1:0;if(mask[i])certainty+=Math.min(1,(d-threshold)/Math.max(1,threshold));}
 const count=mask.reduce((sum,v)=>sum+v,0);
 return {mask,confidence:count?certainty/count:0,warnings:['Colour-only: similar metals and surfaces, shadows and multicoloured backgrounds may be misclassified.'],diagnostics:[sampleDiagnostic(image,model.indices),heat(image,difference,'colour-difference','Minimum CIE76 ΔE to sampled background'),binary(image,mask,'initial-mask','Raw colour classification')]};
}};
