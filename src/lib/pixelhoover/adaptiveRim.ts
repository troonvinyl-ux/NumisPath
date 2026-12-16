import { approximateContour, centralComponent, externalContour } from '@/lib/pixelhoover/contours';
import { ellipseOutline, fitRimEllipse } from '@/lib/pixelhoover/ellipseFit';
import { fillEnclosed } from '@/lib/pixelhoover/morphology';
import { erodeRimMask, smoothRimMask } from '@/lib/pixelhoover/rimMorphology';
import { polygonArea, polygonMask } from '@/lib/pixelhoover/polygon';
import type { HooverPoint } from '@/lib/pixelhoover/types';
export interface AdaptiveRim { outline:HooverPoint[]; circularity:number; method:'ellipse'|'irregular'; smoothedAway:number; shavedAway:number; fitRejected:boolean }
/** Measure a subpixel polygon rather than the Manhattan length of pixel-edge staircases.
 * A raw grid-edge perimeter incorrectly classifies a perfect circle below 0.82. */
export function contourCircularity(points:HooverPoint[]):number {
 const perimeter=points.reduce((s,p,i)=>{const q=points[(i+1)%points.length];return s+Math.hypot(p.x-q.x,p.y-q.y);},0);
 return perimeter?4*Math.PI*Math.abs(polygonArea(points))/(perimeter*perimeter):0;
}
/** No colour/edge veto can grow background teeth back into this final protective mask. */
export function refineAdaptiveRim(points:HooverPoint[],w:number,h:number):AdaptiveRim {
 const contour=approximateContour(points,.75),circularity=contourCircularity(contour),area=Math.abs(polygonArea(contour));
 const touches=contour.some(p=>p.x<=0||p.y<=0||p.x>=w||p.y>=h);
 const ellipse=circularity>.82&&!touches?fitRimEllipse(contour):undefined;
 if(ellipse){
  const fittedArea=Math.PI*ellipse.major*ellipse.minor;
  // Reject a numerically plausible fit that materially changes the observed flan.
  if(fittedArea/area>.90&&fittedArea/area<1.10)return {outline:ellipseOutline(ellipse),circularity,method:'ellipse',smoothedAway:0,shavedAway:0,fitRejected:false};
 }
 const mask=polygonMask(contour,w,h),smooth=smoothRimMask(mask,w,h),eroded=erodeRimMask(smooth,w,h),selected=centralComponent(fillEnclosed(eroded,w,h),w,h);
 let smoothedAway=0,shavedAway=0;for(let p=0;p<mask.length;p++)if(mask[p]&&!selected.mask[p]){if(smooth[p])shavedAway++;else smoothedAway++;}
 return {outline:approximateContour(externalContour(selected.mask,w,h)),circularity,method:'irregular',smoothedAway,shavedAway,fitRejected:circularity>.82};
}
