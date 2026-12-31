import { homography, project } from '@/shared/smartStudio';
import { detectCoinFrame } from '@/services/scanner/coinDetection';
import { scannerDefaults, type ScanFrame, type ScanPoint } from '@/shared/intelligentScanner';

type Component={left:number;right:number;top:number;bottom:number;area:number;points?:number[]};
export interface PrintedPrecisionCalibration {
 squareCorners:ScanPoint[]; markerCentres:ScanPoint[]; imageToMm:number[]; mmToImage:number[];
 rulerTicks:[number,number]; edgeErrorPx:number;
}
const S=45;
const median=(v:number[])=>{const s=[...v].sort((a,b)=>a-b);return s[Math.floor(s.length/2)]??0;};
const distance=(a:ScanPoint,b:ScanPoint)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const rectified:ScanPoint[]=[[0,0],[S,0],[S,S],[0,S]];
function components(frame:ScanFrame,threshold:number):{grey:Float32Array;plates:Component[];markers:Component[]}{
 const {width:w,height:h,channels:k,data}=frame,n=w*h,grey=new Float32Array(n),seen=new Uint8Array(n),queue=new Int32Array(n),plates:Component[]=[],markers:Component[]=[];
 for(let i=0;i<n;i++)grey[i]=.2126*data[i*k]+.7152*data[i*k+1]+.0722*data[i*k+2];
 for(let seed=0;seed<n;seed++){
  if(seen[seed]||grey[seed]>=threshold)continue;
  let a=0,b=1,left=w,right=0,top=h,bottom=0;queue[0]=seed;seen[seed]=1;
  while(a<b){const i=queue[a++],x=i%w,y=Math.floor(i/w);left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
   for(const j of [i-1,i+1,i-w,i+w])if(j>=0&&j<n&&!seen[j]&&grey[j]<threshold&&Math.abs(j%w-x)<=1){seen[j]=1;queue[b++]=j;}
  }
  if(left<2||right>w-3||top<2||bottom>h-3)continue;
  const width=right-left+1,height=bottom-top+1,fill=b/(width*height);
  if(width*height>n*.12&&b>n*.035&&b<n*.80&&width/height>.45&&width/height<2.2&&fill>.30)plates.push({left,right,top,bottom,area:b,points:Array.from(queue.subarray(0,b))});
  else if(width>8&&height>8&&width<w*.17&&height<h*.17&&width/height>.45&&width/height<2.2&&fill>.48)markers.push({left,right,top,bottom,area:b});
 }
 return {grey,plates,markers};
}
function fitLine(points:ScanPoint[]):{a:number;b:number;error:number}|null{
 if(points.length<12)return null;
 let kept=points;
 let a=0,b=0;
 for(let pass=0;pass<3;pass++){
  const n=kept.length,x=kept.reduce((s,p)=>s+p[0],0)/n,y=kept.reduce((s,p)=>s+p[1],0)/n;
  const xx=kept.reduce((s,p)=>s+(p[0]-x)**2,0);
  if(xx<1)return null;a=kept.reduce((s,p)=>s+(p[0]-x)*(p[1]-y),0)/xx;b=y-a*x;
  const error=median(kept.map(p=>Math.abs(p[1]-a*p[0]-b))),limit=Math.max(1.5,error*3);
  const next=kept.filter(p=>Math.abs(p[1]-a*p[0]-b)<=limit);
  if(next.length<points.length*.7)return null;kept=next;
 }
 return {a,b,error:Math.sqrt(kept.reduce((s,p)=>s+(p[1]-a*p[0]-b)**2,0)/kept.length)};
}
/** Fit the actual printed plate edges, not the nominal marker size/spacing. */
function plateCorners(frame:ScanFrame,c:Component):{corners:ScanPoint[];error:number}|null{
 const w=frame.width,h=frame.height,rowL=new Float32Array(h).fill(Infinity),rowR=new Float32Array(h).fill(-Infinity),colT=new Float32Array(w).fill(Infinity),colB=new Float32Array(w).fill(-Infinity);
 for(const i of c.points??[]){const x=i%w,y=Math.floor(i/w);rowL[y]=Math.min(rowL[y],x);rowR[y]=Math.max(rowR[y],x);colT[x]=Math.min(colT[x],y);colB[x]=Math.max(colB[x],y);}
 const left:ScanPoint[]=[],right:ScanPoint[]=[],top:ScanPoint[]=[],bottom:ScanPoint[]=[];
 const dx=c.right-c.left,dy=c.bottom-c.top;
 for(let y=Math.round(c.top+.20*dy);y<=c.bottom-.20*dy;y++)if(Number.isFinite(rowL[y])){left.push([y,rowL[y]-.5]);right.push([y,rowR[y]+.5]);}
 for(let x=Math.round(c.left+.20*dx);x<=c.right-.20*dx;x++)if(Number.isFinite(colT[x])){top.push([x,colT[x]-.5]);bottom.push([x,colB[x]+.5]);}
 const l=fitLine(left),r=fitLine(right),t=fitLine(top),b=fitLine(bottom);if(!l||!r||!t||!b)return null;
 const error=Math.max(l.error,r.error,t.error,b.error);if(error>Math.max(1.4,Math.min(dx,dy)*.004))return null;
 const intersection=(v:typeof l,u:typeof t):ScanPoint=>{const y=(u.a*v.b+u.b)/(1-u.a*v.a),x=v.a*y+v.b;return [x/w,y/h];};
 const corners=[intersection(l,t),intersection(r,t),intersection(r,b),intersection(l,b)];
 if(corners.some(p=>p.some(x=>!Number.isFinite(x)||x<=0||x>=1)))return null;
 const area=Math.abs(corners.reduce((s,p,i)=>s+p[0]*corners[(i+1)%4][1]-p[1]*corners[(i+1)%4][0],0))*w*h/2;
 if(area<c.area*.96||area>c.area*3.1)return null;
 return {corners,error};
}
function evidence(frame:ScanFrame,grey:Float32Array,markers:Component[],corners:ScanPoint[]):PrintedPrecisionCalibration|null{
 const w=frame.width,h=frame.height,map=homography(rectified,corners),inverse=homography(corners,rectified);
 const sample=(x:number,y:number):number=>{const p=project(map,x,y),u=Math.round(p[0]*w-.5),v=Math.round(p[1]*h-.5);return u>=0&&u<w&&v>=0&&v<h?grey[v*w+u]:NaN;};
 // The printed rulers are independent cross-checks of the plate's 45 divisions.
 // Sample away from their continuous baseline to distinguish 1 mm marks from gaps.
 const ticks=(axis:'horizontal'|'vertical'):number=>{
  let best=0;
  for(let off=.65;off<=3.8;off+=.15)for(let phase=-.30;phase<=.31;phase+=.15){
   let pass=0,valid=0;
   for(let i=1;i<45;i++){
    const value=(at:number)=>axis==='horizontal'?sample(at,S+off):sample(-off,at);
    const ink=Math.min(value(i+phase-.12),value(i+phase),value(i+phase+.12));
    const gap=(value(i+phase-.45)+value(i+phase+.45))/2;
    if(Number.isFinite(ink)&&Number.isFinite(gap)){valid++;if(gap>=140&&gap-ink>=45)pass++;}
   }
   if(valid===44)best=Math.max(best,pass);
  }
  return best;
 };
 const rulerTicks:[number,number]=[ticks('horizontal'),ticks('vertical')];
 if(rulerTicks.some(n=>n<35))return null;
 // Older printed labels use simple black boxes with white L/step motifs rather
 // than the newer dictionary. Require all four separate bordered motifs in
 // the correct surrounding positions, but never use their sizes as millimetres.
 const found:ScanPoint[][]=Array.from({length:4},()=>[]);
 for(const c of markers){
  const vertices:ScanPoint[]=[[c.left/w,c.top/h],[(c.right+1)/w,c.top/h],[(c.right+1)/w,(c.bottom+1)/h],[c.left/w,(c.bottom+1)/h]].map(p=>project(inverse,...p as ScanPoint));
  const x0=Math.min(...vertices.map(p=>p[0])),x1=Math.max(...vertices.map(p=>p[0])),y0=Math.min(...vertices.map(p=>p[1])),y1=Math.max(...vertices.map(p=>p[1])),width=x1-x0,height=y1-y0,x=(x0+x1)/2,y=(y0+y1)/2;
  if(width<3||width>8||height<3||height>8||width/height<.65||width/height>1.5)continue;
  const side=x< -5&&x> -17?0:x>S+5&&x<S+17?1:-1,vertical=y< -2&&y> -11?0:y>S+2&&y<S+11?1:-1;
  if(side<0||vertical<0)continue;
  let dark=0,white=0,valid=true;
  // Independently verify the dark outer border and bright payload.
  for(let j=0;j<6;j++)for(let i=0;i<6;i++){
   const value=sample(x0+(i+.5)/6*width,y0+(j+.5)/6*height);if(!Number.isFinite(value)){valid=false;continue;}
   if(i===0||i===5||j===0||j===5){if(value<145)dark++;}
   else if(value>155)white++;
  }
  if(valid&&dark>=18&&white>=2&&white<=11)found[vertical===0?side:side===0?3:2].push(project(map,x,y));
 }
 if(found.some(a=>a.length!==1))return null;
 return {squareCorners:corners,markerCentres:found.map(a=>a[0]),imageToMm:inverse,mmToImage:map,rulerTicks,edgeErrorPx:0};
}
/** Local still-only compatibility with both the earlier printed 45 mm label and
 * the current one. Four visible marker motifs and two independently read rulers
 * are mandatory; no scale inferred from a generic dark rectangle. */
export function detectPrintedPrecisionSquare(frame:ScanFrame,printVerified:boolean):PrintedPrecisionCalibration|null{
 if(!printVerified||!Number.isInteger(frame.width)||!Number.isInteger(frame.height)||frame.width<200||frame.height<200||Math.max(frame.width,frame.height)>1280||![3,4].includes(frame.channels)||frame.data.length!==frame.width*frame.height*frame.channels)return null;
 for(const threshold of [115,145,95,175]){
  const {grey,plates,markers}=components(frame,threshold);
  const candidates:PrintedPrecisionCalibration[]=[];
  for(const plate of plates){
   const fit=plateCorners(frame,plate);if(!fit)continue;
   for(let rot=0;rot<4;rot++){
    const corners=[...fit.corners.slice(rot),...fit.corners.slice(0,rot)];
    try{const e=evidence(frame,grey,markers,corners);if(e)candidates.push({...e,edgeErrorPx:fit.error});}catch{/* reject degenerate geometry */}
   }
  }
  if(candidates.length===1)return candidates[0];if(candidates.length>1)return null;
 }
 return null;
}
export function measurePrintedPrecisionCoin(frame:ScanFrame,c:PrintedPrecisionCalibration):number|null{
 if(c.markerCentres.length!==4||c.rulerTicks.some(n=>n<35))return null;
 const side=320,inset=.75,span=S-2*inset,data=new Uint8Array(side*side*frame.channels);
 for(let y=0;y<side;y++)for(let x=0;x<side;x++){
  const p=project(c.mmToImage,inset+(x+.5)*span/side,inset+(y+.5)*span/side),u=Math.floor(p[0]*frame.width),v=Math.floor(p[1]*frame.height);
  if(!Number.isFinite(u)||!Number.isFinite(v)||u<0||u>=frame.width||v<0||v>=frame.height)return null;
  for(let k=0;k<frame.channels;k++)data[(y*side+x)*frame.channels+k]=frame.data[(v*frame.width+u)*frame.channels+k];
 }
 const d=detectCoinFrame({...frame,width:side,height:side,data},scannerDefaults.minSharpness);
 if(!d||d.confidence<.7||!d.focusAcceptable||d.completeness<.98||d.contour.length<16||Math.hypot(d.centre[0]-.5,d.centre[1]-.5)>.32)return null;
 const points=d.contour.map(([x,y])=>[inset+x*span,inset+y*span] as ScanPoint);
 if(points.some(p=>p.some(v=>v<=.5||v>=S-.5)))return null;
 let max=0;
 for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++)max=Math.max(max,distance(points[i],points[j]));
 return max>1&&max<44?Number(max.toFixed(2)):null;
}
