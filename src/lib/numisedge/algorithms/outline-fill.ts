import type { Algorithm, DiagnosticImage, Raster } from '../core/types';
import { lab, distance, binary, heat, markers } from '../core/image-data';
import { backgroundModel } from '../core/background';
import { components, fillPolygon } from '../core/mask';
import { closeEdges } from '../core/gradients';
import { contours, overlay } from '../core/contour';

/** Fill every enclosed region using ONLY the selected exterior fence.
 * Exterior is four-connected to the frame; internal colour/relief never
 * becomes a transparency decision. No circle/ellipse or truth mask is used.
 */
function fillExterior(fence:Uint8Array,w:number,h:number):Uint8Array {
 const exterior=new Uint8Array(fence.length),queue=new Int32Array(fence.length);let tail=0;
 const visit=(i:number)=>{if(i>=0&&!fence[i]&&!exterior[i]){exterior[i]=1;queue[tail++]=i;}};
 for(let x=0;x<w;x++){visit(x);visit((h-1)*w+x);}
 for(let y=1;y<h-1;y++){visit(y*w);visit(y*w+w-1);}
 for(let head=0;head<tail;head++){
  const i=queue[head],x=i%w,y=Math.floor(i/w);
  if(x)visit(i-1);if(x<w-1)visit(i+1);if(y)visit(i-w);if(y<h-1)visit(i+w);
 }
 return exterior.map(v=>v?0:1);
}

function whitePreview(image:Raster,mask:Uint8Array):DiagnosticImage {
 const data=image.data.slice();
 for(let i=0;i<mask.length;i++)if(!mask[i])data.set([255,255,255,255],i*4);
 return {...image,data,id:'white-composite',label:'White layer outside filled fence (processing preview)'};
}

export const outlineFill:Algorithm={id:'outline',version:'1.0.0',run(image,p){
 const {width:w,height:h}=image,short=Math.min(w,h),size=w*h,colour=lab(image);
 const cx=Math.min(w-1,Math.floor(Number(p.centreX)*w)),cy=Math.min(h-1,Math.floor(Number(p.centreY)*h));
 const radius=Math.max(1,Math.round(short*Number(p.seedRadius))),seed:number[]=[],seedChannels:number[][]=[[],[],[]];
 for(let y=Math.max(0,cy-radius);y<=Math.min(h-1,cy+radius);y++)for(let x=Math.max(0,cx-radius);x<=Math.min(w-1,cx+radius);x++){
  if(Math.hypot(x-cx,y-cy)>radius)continue;
  const i=y*w+x;seed.push(i);for(let c=0;c<3;c++)seedChannels[c].push(colour[i*3+c]);
 }
 const foreground=seedChannels.map(v=>{v.sort((a,b)=>a-b);return v[Math.floor(v.length/2)];});
 // Border sampling is a robust vote for the dominant surface, rather than
 // treating every object or neighbouring coin touching the frame as background.
 const model=backgroundModel(image,colour,Number(p.samplingArea)),counts=new Uint32Array(model.centres.length/3);
 const assignment=(i:number)=>{let k=0,best=Infinity;for(let c=0;c<counts.length;c++){const d=distance(colour,i*3,model.centres,c*3);if(d<best){best=d;k=c;}}return k;};
 for(const i of model.indices)counts[assignment(i)]++;
 const ranked=Array.from(counts.keys()).sort((a,b)=>counts[b]-counts[a]);
 const selected:number[]=[];let votes=0;
 for(const k of ranked){
  if(!counts[k])continue;
  // Never let a minor rim-coloured border cluster contaminate the dominant background vote.
  if(selected.length&&distance(model.centres,k*3,foreground,0)<Number(p.minimumContrast)*2)continue;
  selected.push(k);votes+=counts[k];
  if(votes>=model.indices.length*Number(p.backgroundSupport))break;
 }
 const bgSamples=model.indices.filter(i=>selected.includes(assignment(i)));
 const samples=markers(image,bgSamples,'dominant-background','Dominant surface samples (minor border objects excluded where possible)');
 const seedDiagnostic=markers(image,seed,'foreground-seed','Probable interior seed (adjust centre if needed)');
 const separation=Math.min(...selected.map(k=>distance(model.centres,k*3,foreground,0)));
 const warnings=['Outline hypothesis uses robust perimeter / interior colour evidence, bounded gap closing and outer-component fill, not a circle or a generative redraw. Touching objects and similar colours can still give the wrong fence.'];
 const empty=new Uint8Array(size);
 if(!selected.length||!Number.isFinite(separation)||separation<Number(p.minimumContrast))return {mask:empty,failed:true,confidence:0,warnings:[...warnings,'Interior seed is insufficiently distinct from the selected surface; no fence invented.'],diagnostics:[samples,seedDiagnostic]};
 const affinity=new Float32Array(size),rough=new Uint8Array(size);
 for(let i=0;i<size;i++){
  let bg=Infinity;for(const k of selected)bg=Math.min(bg,distance(colour,i*3,model.centres,k*3));
  const fg=distance(colour,i*3,foreground,0);
  affinity[i]=bg/(bg+fg+1e-6);
  if(bg>=Number(p.minimumContrast)*.5&&affinity[i]>=Number(p.foregroundAffinity))rough[i]=1;
 }
 const gap=Number(p.bridgeGap),closed=closeEdges(rough,w,h,gap);
 // Closing must not erase evidence at the frame and disguise a cropped coin.
 for(let i=0;i<size;i++)if(rough[i])closed[i]=1;
 const candidates=components(closed,w,h).filter(c=>c.indices.length>=size*Number(p.minimumArea));
 // Choose a component that intersects the probable interior, not the largest unrelated object.
 const seedSet=new Set(seed);
 const rankedCandidates=candidates.map(c=>({c,overlap:c.indices.reduce((n,i)=>n+(seedSet.has(i)?1:0),0)}))
  .filter(v=>v.overlap>0).sort((a,b)=>b.overlap-a.overlap||b.c.indices.length-a.c.indices.length);
 const candidate=rankedCandidates[0]?.c,chosen=new Uint8Array(size);
 const diagnostics=[samples,seedDiagnostic,heat(image,affinity,'affinity','Interior versus dominant surface evidence',1),binary(image,rough,'rough-outline','Unbridged foreground evidence'),binary(image,closed,'bridged-outline','Gap-bridged evidence (configured radius)')];
 if(!candidate)return {mask:empty,failed:true,confidence:0,warnings:[...warnings,'No sufficiently large connected outline intersects the chosen interior seed.'],diagnostics};
 for(const i of candidate.indices)chosen[i]=1;
 // Trace the exterior, ignore all internal detail, then fill the mould.
 const enclosed=fillExterior(chosen,w,h),outline=contours(enclosed,w,h);
 const validFence=outline.valid&&outline.loops.length===1;
 // Only the traced exterior polygon controls the final alpha. Rasterise the
 // entire fenced area, including every interior colour, inscription and pit.
 const mask=validFence?fillPolygon(outline.loops[0],w,h):enclosed;
 const coverage=mask.reduce((n,v)=>n+v,0)/size,filled=mask.reduce((n,v,i)=>n+(v&&!chosen[i]?1:0),0);
 const touchesFrame=mask.some((v,i)=>v&&(i%w===0||i%w===w-1||i<w||i>=size-w));
 const failed=touchesFrame||!validFence||coverage>Number(p.maximumArea);
 if(touchesFrame)warnings.push('The hypothesised fence reaches the photograph edge; the full object may be cropped.');
 if(!validFence)warnings.push('The outer fence is ambiguous or not a single closed contour.');
 if(coverage>Number(p.maximumArea))warnings.push('Filled outline exceeds the configured maximum area.');
 if(gap)warnings.push('Gap closing radius: '+gap+' processing pixels (can change the contour).');
 warnings.push('Filled '+filled+' enclosed interior pixels; no independent accuracy is implied.');
 return {mask,failed,confidence:failed?0:Math.min(1,separation/60)*Math.min(1,votes/model.indices.length),warnings,diagnostics:[...diagnostics,binary(image,chosen,'selected-outline','Selected connected outline before filling'),{...overlay(image,outline.loops),id:'outer-fence',label:'Single exterior fence hypothesis'},binary(image,mask,'filled-fence','Filled silhouette; internal detail ignored'),whitePreview(image,mask)]};
}};
