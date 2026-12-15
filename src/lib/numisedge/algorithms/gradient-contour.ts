import type { Algorithm } from '../core/types';
import { luminance, heat, binary } from '../core/image-data';
import { blur, sobel, hysteresis, closeEdges } from '../core/gradients';
import { components } from '../core/mask';
import { contours, overlay } from '../core/contour';
export const gradientContour:Algorithm={id:'gradient',version:'1.0.0',run(image,p){
 const {width:w,height:h}=image,strength=sobel(blur(luminance(image),w,h,Number(p.noiseRadius)),w,h),gain=Number(p.gradientSensitivity);for(let i=0;i<strength.length;i++)strength[i]*=gain;
 const edges=hysteresis(strength,w,h,Number(p.edgeLow),Number(p.edgeHigh)),closed=closeEdges(edges,w,h,Number(p.maxGap)),candidateMap=new Uint8Array(w*h);
 const candidates=components(closed,w,h,0).filter(c=>!c.touchesEdge&&c.indices.length>=w*h*Number(p.minimumSize));
 const rank=(c:typeof candidates[number])=>{let sx=0,sy=0;for(const i of c.indices){sx+=i%w;sy+=Math.floor(i/w);}const proximity=1-Math.min(1,Math.hypot(sx/c.indices.length/w-.5,sy/c.indices.length/h-.5));return c.indices.length*proximity*(c.containsCentre?1.5:1);};
 candidates.sort((a,b)=>rank(b)-rank(a));for(const c of candidates)for(const i of c.indices)candidateMap[i]=1;
 const mask=new Uint8Array(w*h);if(candidates[0])for(const i of candidates[0].indices)mask[i]=1;
 return {mask,confidence:candidates.length?Math.min(1,candidates[0].indices.length/(w*h*.5)):0,failed:!candidates.length,warnings:[...(candidates.length?[]:['No enclosing connected edge barrier found.']),'Sobel + hysteresis, optional bounded morphological closing; not full Canny. Interior regions exclude edge-band pixels; inscriptions may create competing enclosures. No circular fit.'],diagnostics:[heat(image,strength,'gradient','Sobel gradient strength'),binary(image,edges,'edges','Hysteresis edge map'),binary(image,closed,'closed-edges','Edges after explicit gap closing'),binary(image,candidateMap,'candidates','All enclosed candidate interiors'),{...overlay(image,contours(candidateMap,w,h).loops),id:'candidate-contours',label:'Candidate enclosing contours on original'},binary(image,mask,'initial-mask','Selected central exterior-contour interior')]};
}};
