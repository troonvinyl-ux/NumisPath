import type { Algorithm, DiagnosticImage, Raster } from '../core/types';
import { binary } from '../core/image-data';
import { analysisImage } from '../core/analysis-image';
import { components } from '../core/mask';
import { contours, overlay } from '../core/contour';

const median=(a:number[])=>{a.sort((x,y)=>x-y);return a[Math.floor(a.length/2)];};
interface Stops { start:Int32Array; end:Int32Array; rawStart:Int32Array; rawEnd:Int32Array }

/** Scan from both ends of every line. A stop is a locally strongest change
 * between adjacent brightness bands, not a threshold on absolute brightness.
 * Only the first qualifying peak from each end is used. The small transverse
 * averaging band rejects isolated background noise before the scan starts. */
function scan(gray:Uint8Array,w:number,h:number,vertical:boolean,band:number,support:number,threshold:number,polarity:number,continuity:number):Stops {
 const length=vertical?h:w,lines=vertical?w:h,half=Math.floor(support/2),radius=Math.floor(continuity/2);
 const rawStart=new Int32Array(lines).fill(-1),rawEnd=new Int32Array(lines).fill(-1);
 const start=new Int32Array(lines).fill(length),end=new Int32Array(lines).fill(-1);
 const prefix=new Float64Array(length+1),diff=new Float64Array(length);
 const pixel=(l:number,x:number)=>gray[vertical?x*w+l:l*w+x];
 for(let l=0;l<lines;l++){
  prefix[0]=0;diff.fill(0);
  for(let x=0;x<length;x++){
   let sum=0;for(let d=-half;d<=half;d++)sum+=pixel(Math.max(0,Math.min(lines-1,l+d)),x);
   prefix[x+1]=prefix[x]+sum/support;
  }
  const b=Math.min(band,Math.floor(length/2));
  for(let x=b;x<=length-b;x++) diff[x]=(prefix[x+b]-2*prefix[x]+prefix[x-b])/b;
  const score=(x:number,forward:boolean)=>polarity?diff[x]*polarity*(forward?1:-1):Math.abs(diff[x]);
  const peak=(x:number,forward:boolean)=>{
   const v=score(x,forward);if(v<threshold)return false;
   for(let d=-b;d<=b;d++){const j=x+d;if(j>=b&&j<=length-b&&score(j,forward)>v+1e-6)return false;}
   return true;
  };
  for(let x=b;x<=length-b;x++)if(peak(x,true)){rawStart[l]=x;break;}
  for(let x=length-b;x>=b;x--)if(peak(x,false)){rawEnd[l]=x;break;}
  if(rawStart[l]>=0&&rawEnd[l]-rawStart[l]>=2){start[l]=rawStart[l];end[l]=rawEnd[l];}
 }
 // Keep stop positions only where neighbouring lines support a coherent span.
 const a=start.slice(),b=end.slice();
 if(radius)for(let l=0;l<lines;l++){
  const left:number[]=[],right:number[]=[];
  for(let d=-radius;d<=radius;d++){const j=Math.max(0,Math.min(lines-1,l+d));left.push(a[j]);right.push(b[j]);}
  start[l]=median(left);end[l]=median(right);
 }
 return {start,end,rawStart,rawEnd};
}
function largest(mask:Uint8Array,w:number,h:number){
 const best=components(mask,w,h).sort((a,b)=>b.indices.length-a.indices.length)[0],out=new Uint8Array(mask.length);
 if(best)for(const i of best.indices)out[i]=1;return out;
}
function fill(mask:Uint8Array,w:number,h:number){
 const out=mask.slice();for(const c of components(out,w,h,0))if(!c.touchesEdge)for(const i of c.indices)out[i]=1;return out;
}
/** Bounded repair from the joint evidence; never invent a circle, ellipse or
 * unlimited hull. Single-axis evidence can only extend the mask by N pixels. */
function repair(mask:Uint8Array,other:Uint8Array,w:number,h:number,radius:number){
 if(!radius)return mask.slice();
 const d=new Uint16Array(mask.length);for(let i=0;i<d.length;i++)d[i]=mask[i]?0:65534;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(x)d[i]=Math.min(d[i],d[i-1]+1);if(y)d[i]=Math.min(d[i],d[i-w]+1);}
 for(let y=h-1;y>=0;y--)for(let x=w-1;x>=0;x--){const i=y*w+x;if(x<w-1)d[i]=Math.min(d[i],d[i+1]+1);if(y<h-1)d[i]=Math.min(d[i],d[i+w]+1);}
 const out=mask.map((v,i)=>v||other[i]&&d[i]<=radius?1:0);
 // A one-pixel cross opening and closing suppress tiny isolated protrusions.
 const morph=(input:Uint8Array,erode:boolean)=>{
  const result=new Uint8Array(input.length);
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x;
   result[i]=erode?(input[i]&&input[i-1]&&input[i+1]&&input[i-w]&&input[i+w]?1:0):(input[i]||input[i-1]||input[i+1]||input[i-w]||input[i+w]?1:0);
  }return result;
 };
 return morph(morph(morph(morph(out,true),false),false),true);
}
function markStops(image:Raster,gray:Uint8Array,rows:Stops,cols:Stops):DiagnosticImage{
 const {width:w,height:h}=image,data=new Uint8ClampedArray(image.data.length);
 for(let i=0;i<gray.length;i++)data.set([gray[i],gray[i],gray[i],255],i*4);
 const dot=(x:number,y:number,colour:number[])=>{if(x>=0&&x<w&&y>=0&&y<h)data.set(colour,(y*w+x)*4);};
 for(let y=0;y<h;y++){dot(rows.rawStart[y],y,[45,210,255,255]);dot(rows.rawEnd[y]-1,y,[255,120,45,255]);}
 for(let x=0;x<w;x++){dot(x,cols.rawStart[x],[80,235,100,255]);dot(x,cols.rawEnd[x]-1,[230,70,255,255]);}
 return {width:w,height:h,data,id:'first-stops',label:'Raw first stops: left cyan, right orange, top green, bottom magenta'};
}
export const outsideInBoundary:Algorithm={id:'outside',version:'1.1.0',run(image,p){
 const {width:w,height:h}=image,size=w*h,analysis=analysisImage(image,p,'709'),gray=analysis.values;
 const occupied=new Set(gray),flat=occupied.size<=2&&p.noiseMode==='auto',band=flat?1:Number(p.comparisonBand),support=flat?1:Number(p.lineSupport),continuity=flat?1:Number(p.continuityLines),gap=flat?0:Number(p.repairRadius);
 const border:number[]=[],inside:number[]=[];
 for(let y=0;y<h;y+=3)for(let x=0;x<w;x+=3){
  if(x<w*.05||x>=w*.95||y<h*.05||y>=h*.95)border.push(gray[y*w+x]);
  if(x>=w*.4&&x<w*.6&&y>=h*.4&&y<h*.6)inside.push(gray[y*w+x]);
 }
 const direction=median(inside)-median(border),polarity=p.polarity==='bright'?1:p.polarity==='dark'?-1:p.polarity==='either'?0:Math.abs(direction)>=8?Math.sign(direction):0;
 const threshold=Number(p.minimumDifferential);
 const rows=scan(gray,w,h,false,band,support,threshold,polarity,continuity),cols=scan(gray,w,h,true,band,support,threshold,polarity,continuity);
 const rowMask=new Uint8Array(size),colMask=new Uint8Array(size),joint=new Uint8Array(size),union=new Uint8Array(size);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;
  rowMask[i]=x>=rows.start[y]&&x<rows.end[y]?1:0;colMask[i]=y>=cols.start[x]&&y<cols.end[x]?1:0;
  joint[i]=rowMask[i]&colMask[i];union[i]=rowMask[i]|colMask[i];
 }
 const jointCount=joint.reduce((n,v)=>n+v,0),unionCount=union.reduce((n,v)=>n+v,0),agreement=jointCount/Math.max(1,unionCount);
 const chosen=fill(largest(joint,w,h),w,h),before=chosen.reduce((n,v)=>n+v,0);
 const mask=fill(largest(repair(chosen,union,w,h,gap),w,h),w,h),count=mask.reduce((n,v)=>n+v,0),outline=contours(mask,w,h);
 const diagnostics:DiagnosticImage[]=[analysis.diagnostic,markStops(image,gray,rows,cols),binary(image,rowMask,'horizontal-span','Left/right paired stops'),binary(image,colMask,'vertical-span','Top/bottom paired stops'),binary(image,joint,'scan-agreement','Both scan axes agree — before repair'),binary(image,mask,'filled-fence','Filled continuous fence after bounded repair'),{...overlay(image,outline.loops),id:'outside-fence',label:'Outside-in fence on original colour photo'}];
 const warnings=[`8-bit analysis: ${analysis.description}; ${polarity===1?'brighter':polarity===-1?'darker':'either-polarity'} first differential ≥ ${threshold}/255. Band ${band}px, line support ${support}, continuity ${continuity}, repair ≤ ${gap}px. Original RGB is not altered.`,'Four outside-in scan directions; no circle fitting or other detector. Paired scanlines can bridge deep concavities and can stop at shadows or inside a weak rim.'];
 if(p.analysisInvert==='on')warnings.push('Inversion reverses transition sign, not magnitude. With automatic or either polarity it cannot by itself improve an absolute edge differential.');
 const atFrame=mask.some((v,i)=>v&&(i%w===0||i%w===w-1||i<w||i>=size-w));
 const failed=count<size*.02||count>size*.90||agreement<.70||!outline.valid||outline.loops.length!==1||atFrame;
 if(agreement<.70)warnings.push('Horizontal and vertical scans disagree too strongly to trust this fence ('+Math.round(agreement*100)+'% shared directional area).');
 if(failed)warnings.push('No reliable single enclosed fence or object exceeds area limits; do not treat this as a successful cutout.');
 // This is evidence agreement, NOT accuracy or a promise of a correct rim.
 if(!failed&&gap)warnings.push(`Joint scan evidence ${before} pixels; repaired mask ${count} pixels. Inspect original rim; real-photo accuracy is unverified.`);
 return {mask,failed,confidence:failed?0:Math.min(1,before/Math.max(1,count))*agreement*.7,warnings,diagnostics};
}};
