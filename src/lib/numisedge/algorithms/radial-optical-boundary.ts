import type { Algorithm, DiagnosticImage, Point } from '../core/types';
import { radialProfiles, selectRadial } from '../core/radial';
import { fillPolygon } from '../core/mask';
import { heat, markers } from '../core/image-data';
export const radialOpticalBoundary:Algorithm={id:'radial',version:'1.0.0',run(image,p){
 const {width:w,height:h}=image,cx=Number(p.centreX)*w,cy=Number(p.centreY)*h,profiles=radialProfiles(image,p),missing=profiles.filter(v=>!v.candidates.length).length;
 const reliable=selectRadial(profiles,p,Math.min(w,h)),points:Point[]=[],candidateIndices:number[]=[],strength=new Float32Array(w*h),highlights=new Float32Array(w*h),shadows=new Float32Array(w*h),lineData=image.data.slice();
 for(const profile of profiles){const dx=Math.cos(profile.angle),dy=Math.sin(profile.angle);
  for(let r=0;r<profile.intensities.length;r+=4){const x=Math.floor(cx+dx*r),y=Math.floor(cy+dy*r);if(x>=0&&y>=0&&x<w&&y<h&&Math.round(profile.angle*profiles.length/(2*Math.PI))%12===0)lineData.set([90,190,210,255],(y*w+x)*4);}
  for(const c of profile.candidates){const x=Math.floor(cx+dx*c.radius),y=Math.floor(cy+dy*c.radius);if(x>=0&&y>=0&&x<w&&y<h){const i=y*w+x;candidateIndices.push(i);strength[i]=Math.max(strength[i],c.score);highlights[i]=Math.max(highlights[i],c.highlight);shadows[i]=Math.max(shadows[i],c.shadow);}}
  if(profile.selectedRadius!==null)points.push({x:cx+dx*profile.selectedRadius,y:cy+dy*profile.selectedRadius});
 }
 const mask=reliable?fillPolygon(points,w,h):new Uint8Array(w*h),lines:DiagnosticImage={...image,data:lineData,id:'rays',label:'Radial sampling (every twelfth direction drawn)'};
 return {mask,confidence:profiles.reduce((s,r)=>s+r.confidence,0)/profiles.length,profiles,failed:!reliable,warnings:[...(reliable?[]:['Missing optical evidence exceeds permitted interpolation; no contour accepted.']),...(missing?[`${missing} directions lacked direct evidence; permitted interpolation is disclosed in profiles.`]:[]),'Star-shaped, approximately central objects only. Concavities, occlusion, off-centre framing and cast shadows can defeat this heuristic. Strongest optical edge is not automatically the physical rim.'],diagnostics:[lines,markers(image,candidateIndices,'radial-candidates','All candidate transition positions'),heat(image,strength,'radial-confidence','Candidate optical evidence strength',1),heat(image,highlights,'highlights','Candidate highlight signatures',255),heat(image,shadows,'shadows','Candidate dark-trough / shadow signatures',255)]};
}};
