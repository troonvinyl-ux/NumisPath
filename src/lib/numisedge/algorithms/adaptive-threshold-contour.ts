import type { Algorithm, DiagnosticImage, Raster } from '../core/types';
import { binary } from '../core/image-data';
import { components, fillPolygon } from '../core/mask';
import { contours, overlay } from '../core/contour';
import { closeEdges } from '../core/gradients';

/** Conventional display grayscale, evaluated only for detection (never output RGB). */
function grayscale(image:Raster):Float32Array {
 const values=new Float32Array(image.width*image.height);
 for(let i=0;i<values.length;i++){const j=i*4;values[i]=Math.round(.299*image.data[j]+.587*image.data[j+1]+.114*image.data[j+2]);}
 return values;
}
function histogram(values:ArrayLike<number>):Uint32Array {
 const counts=new Uint32Array(256);
 for(let i=0;i<values.length;i++)counts[Math.min(255,Math.max(0,Math.round(values[i])))]++;
 return counts;
}
/** Separable Gaussian with mirrored boundaries, no external libraries. */
function gaussian(values:Float32Array,w:number,h:number,kernel:number):Float32Array {
 if(kernel===1)return values.slice();
 const r=(kernel-1)/2,sigma=.3*(r-1)+.8,weights=Array.from({length:kernel},(_,i)=>Math.exp(-((i-r)**2)/(2*sigma*sigma)));
 const sum=weights.reduce((a,b)=>a+b,0);for(let i=0;i<kernel;i++)weights[i]/=sum;
 const reflect=(i:number,n:number)=>i<0?-i:i>=n?2*n-i-2:i;
 const temp=new Float32Array(values.length),out=new Float32Array(values.length);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){let v=0;for(let i=-r;i<=r;i++)v+=weights[i+r]*values[y*w+reflect(x+i,w)];temp[y*w+x]=v;}
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){let v=0;for(let i=-r;i<=r;i++)v+=weights[i+r]*temp[reflect(y+i,h)*w+x];out[y*w+x]=Math.round(v);}
 return out;
}
/** Maximise between-class variance. No knowledge of shape or test fixture. */
function otsu(counts:Uint32Array):number {
 const total=counts.reduce((n,c)=>n+c,0),totalIntensity=counts.reduce((n,c,i)=>n+c*i,0);
 let lower=0,lowerIntensity=0,best=-1,threshold=0;
 for(let i=0;i<255;i++){
  lower+=counts[i];lowerIntensity+=counts[i]*i;const upper=total-lower;if(!lower||!upper)continue;
  const delta=lowerIntensity/lower-(totalIntensity-lowerIntensity)/upper;
  const score=(lower/total)*(upper/total)*delta*delta;if(score>best){best=score;threshold=i;}
 }
 return threshold;
}
function monochrome(image:Raster,values:ArrayLike<number>,id:string,label:string):DiagnosticImage {
 const data=new Uint8ClampedArray(image.data.length);
 for(let i=0;i<values.length;i++){const v=Math.round(values[i]);data.set([v,v,v,255],i*4);}
 return {...image,data,id,label};
}
function whiteLayer(image:Raster,mask:Uint8Array):DiagnosticImage {
 const data=image.data.slice();for(let i=0;i<mask.length;i++)if(!mask[i])data.set([255,255,255,255],i*4);
 return {...image,data,id:'white-composite',label:'White outside the selected exterior contour (processing preview)'};
}

export const adaptiveThresholdContour:Algorithm={id:'threshold',version:'1.0.0',run(image,p){
 const {width:w,height:h}=image,size=w*h,gray=grayscale(image),originalHistogram=histogram(gray);
 const occupied=originalHistogram.reduce((n,c)=>n+(c>0?1:0),0),kernel=String(p.blurKernel)==='auto'?(occupied<=2?1:5):Number(p.blurKernel);
 const blurred=gaussian(gray,w,h,kernel),counts=histogram(blurred);
 const threshold=String(p.thresholdMode)==='otsu'?otsu(counts):Number(p.fixedThreshold);
 let lower=0,upper=0,lowerSum=0,upperSum=0;
 counts.forEach((c,i)=>{if(i<=threshold){lower+=c;lowerSum+=c*i;}else{upper+=c;upperSum+=c*i;}});
 const separation=lower&&upper?upperSum/upper-lowerSum/lower:0;
 const warnings=[`Gaussian ${kernel} × ${kernel}; ${String(p.thresholdMode)==='otsu'?'Otsu':'fixed'} threshold ${threshold} / 255. Bright/dark polarity is evaluated independently of shape.`,'Grayscale thresholding can miss low-contrast rims, retain shadows, or merge touching objects. No circular fit; inspect the physical edge.'];
 const diagnostics=[monochrome(image,gray,'luminance','Original grayscale (detection only)'),monochrome(image,blurred,'blurred',`Gaussian ${kernel} × ${kernel} grayscale (detection only)`)];
 if(separation<Number(p.minimumContrast))return {mask:new Uint8Array(size),confidence:0,failed:true,warnings:[...warnings,'Insufficient separation between threshold classes; no contour invented.'],diagnostics};
 const bright=Uint8Array.from(blurred,v=>v>threshold?1:0),dark=bright.map(v=>v?0:1);
 diagnostics.push(binary(image,bright,'bright-threshold','Bright-class threshold evidence'),binary(image,dark,'dark-threshold','Dark-class threshold evidence'));
 const cx=w*Number(p.centreX),cy=h*Number(p.centreY),seedRadius=Math.max(1,Math.min(w,h)*Number(p.seedRadius)),nearCentre=new Uint8Array(size);let seedSize=0;
 for(let y=Math.max(0,Math.floor(cy-seedRadius));y<Math.min(h,Math.ceil(cy+seedRadius));y++)for(let x=Math.max(0,Math.floor(cx-seedRadius));x<Math.min(w,Math.ceil(cx+seedRadius));x++)if(Math.hypot(x+.5-cx,y+.5-cy)<=seedRadius){nearCentre[y*w+x]=1;seedSize++;}
 type Candidate={polarity:string;mask:Uint8Array;valid:boolean;coverage:number;overlap:number;touchesFrame:boolean};
 const candidates:Candidate[]=[],gap=Number(p.bridgeGap),minimum=Number(p.minimumArea),maximum=Number(p.maximumArea);
 const polarity=String(p.polarity);
 for(const [name,raw] of [['bright',bright],['dark',dark]] as const){
  if(polarity!=='auto'&&polarity!==name)continue;
  const joined=closeEdges(raw,w,h,gap);
  // Preserve frame contact even when closing erodes the outside of the image.
  if(gap)for(let i=0;i<size;i++)if(raw[i])joined[i]=1;
  // Process a bounded set of the largest components in each polarity.
  // Interior text is not allowed to become separate final holes.
  const regions=components(joined,w,h).filter(c=>c.indices.length>=size*minimum*.25)
   .sort((a,b)=>b.indices.length-a.indices.length).slice(0,6);
  for(const region of regions){
   const filled=new Uint8Array(size);for(const i of region.indices)filled[i]=1;
   for(const hole of components(filled,w,h,0))if(!hole.touchesEdge)for(const i of hole.indices)filled[i]=1;
   const area=filled.reduce((n,v)=>n+v,0),coverage=area/size;
   if(coverage<minimum)continue;
   const overlap=filled.reduce((n,v,i)=>n+(v&&nearCentre[i]?1:0),0)/Math.max(1,seedSize);
   if(overlap<.25)continue;
   const fence=contours(filled,w,h),singleClosed=fence.valid&&fence.loops.length===1;
   const valid=singleClosed&&!region.touchesEdge&&coverage<=maximum&&overlap>=.5;
   candidates.push({polarity:name,mask:filled,valid,coverage,overlap,touchesFrame:region.touchesEdge});
  }
 }
 // Prefer a central enclosed candidate; a frame-connected region is evidence
 // of an unreliable cutout, never a successful background isolation.
 const score=(c:Candidate)=>c.overlap*2+c.coverage*.5;
 candidates.sort((a,b)=>Number(b.valid)-Number(a.valid)||score(b)-score(a));
 const best=candidates[0];
 if(!best)return {mask:new Uint8Array(size),confidence:0,failed:true,warnings:[...warnings,'No large threshold region encloses enough of the interior seed.'],diagnostics};
 const fence=contours(best.mask,w,h),validFence=fence.valid&&fence.loops.length===1,mask=validFence?fillPolygon(fence.loops[0],w,h):best.mask;
 if(best.touchesFrame)warnings.push('Selected contour touches the photograph edge; the full coin may not be isolated.');
 if(best.coverage>maximum)warnings.push('Selected region exceeds maximum silhouette area.');
 if(!validFence)warnings.push('Selected contour is not a single valid exterior fence.');
 if(best.overlap<.5)warnings.push('Selected region covers less than half the interior seed.');
 if(gap)warnings.push('Gap closing radius: '+gap+' processing px.');
 warnings.push('Selected '+best.polarity+' polarity from '+candidates.length+' central candidate(s); confidence is a heuristic, not accuracy.');
 diagnostics.push({...overlay(image,fence.loops),id:'selected-contour',label:'Selected '+best.polarity+' exterior contour'},whiteLayer(image,mask));
 return {mask,confidence:best.valid?Math.min(1,separation/80)*best.overlap:0,failed:!best.valid,warnings,diagnostics};
}};
