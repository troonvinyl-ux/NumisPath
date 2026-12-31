import { precisionLabel } from '@/constants/precisionLabel';
import { homography,project } from '@/shared/smartStudio';
import type { ScanCalibration,ScanFrame,ScanPoint } from '@/shared/intelligentScanner';
/** Still-only, four-marker-calibrated diameter fallback. Do not use for masks,
 * photo acceptance or live tracking. Independent thresholds must agree. */
export function measurePlateSilhouette(frame:ScanFrame,calibration:ScanCalibration):number|null{
 if(!calibration.printVerified||calibration.markerCentres.length!==4||calibration.reprojectionPx>2)return null;
 try{
  const s=precisionLabel.square,side=320,inset=.5,span=s.width-2*inset;
  const map=homography(precisionLabel.anchors.map(a=>[a.x,a.y] as ScanPoint),calibration.markerCentres);
  const pixels=new Float32Array(side*side*3),border:number[][]=[[],[],[]];
  for(let y=0;y<side;y++)for(let x=0;x<side;x++){
   const [u,v]=project(map,s.x+inset+(x+.5)*span/side,s.y+inset+(y+.5)*span/side);
   if(!Number.isFinite(u)||!Number.isFinite(v)||u<0||u>=1||v<0||v>=1)return null;
   const i=(y*side+x)*3,j=(Math.floor(v*frame.height)*frame.width+Math.floor(u*frame.width))*frame.channels;
   for(let c=0;c<3;c++){
    const value=pixels[i+c]=frame.data[j+c];
    if(x<3||x>=side-3||y<3||y>=side-3)border[c].push(value);
   }
  }
  const median=(v:number[])=>{v.sort((a,b)=>a-b);return v[Math.floor(v.length/2)];};
  const background=border.map(median);
  // Black plate must be sufficiently dark and uniform, even if grey thermal ink.
  if(background.some(v=>v>155)||border.some((values,c)=>values.filter(v=>Math.abs(v-background[c])>22).length>values.length*.10))return null;
  const n=side*side,dist=new Float32Array(n);
  for(let i=0;i<n;i++)dist[i]=Math.hypot(...background.map((v,c)=>pixels[i*3+c]-v))/Math.sqrt(3);
  const measure=(threshold:number)=>{
   const raw=new Uint8Array(n),mask=new Uint8Array(n),seen=new Uint8Array(n),queue=new Int32Array(n);
   for(let i=0;i<n;i++)raw[i]=dist[i]>threshold?1:0;
   for(let y=1;y<side-1;y++)for(let x=1;x<side-1;x++){let votes=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)votes+=raw[(y+dy)*side+x+dx];mask[y*side+x]=votes>=5?1:0;}
   const candidates:{diameter:number;area:number}[]=[];
   for(let seed=0;seed<n;seed++){
    if(!mask[seed]||seen[seed])continue;let a=0,b=1,l=side,r=0,t=side,bot=0,sx=0,sy=0;queue[0]=seed;seen[seed]=1;
    while(a<b){const i=queue[a++],x=i%side,y=Math.floor(i/side);l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);bot=Math.max(bot,y);sx+=x;sy+=y;
     for(const j of [i-1,i+1,i-side,i+side])if(j>=0&&j<n&&!seen[j]&&mask[j]&&Math.abs(j%side-x)<=1){seen[j]=1;queue[b++]=j;}
    }
    const bw=r-l+1,bh=bot-t+1,fill=b/(bw*bh);
    if(b<120||l<3||t<3||r>=side-3||bot>=side-3||fill<.48||fill>.94||bw/bh<.55||bw/bh>1.8||Math.hypot(sx/b-side/2,sy/b-side/2)>side*.27)continue;
    const cx=sx/b,cy=sy/b,radii=new Float32Array(72),points:Array<ScanPoint|undefined>=Array(72);
    for(let j=0;j<b;j++){const i=queue[j];if(mask[i-1]&&mask[i+1]&&mask[i-side]&&mask[i+side])continue;
     const x=i%side,y=Math.floor(i/side),bin=Math.min(71,Math.floor((Math.atan2(y-cy,x-cx)+Math.PI)*72/(2*Math.PI))),radius=Math.hypot(x-cx,y-cy);
     if(radius>radii[bin]){radii[bin]=radius;points[bin]=[x,y];}
    }
    const contour=points.filter((p):p is ScanPoint=>!!p);
    if(contour.length<68)continue;
    let max=0;for(let i=0;i<contour.length;i++)for(let j=i+1;j<contour.length;j++)max=Math.max(max,Math.hypot(contour[i][0]-contour[j][0],contour[i][1]-contour[j][1]));
    if(max>0)candidates.push({diameter:max*span/side,area:b});
   }
   candidates.sort((a,b)=>b.area-a.area);
   if(!candidates.length||candidates.length>1&&candidates[1].area>candidates[0].area*.2)return null;
   return candidates[0].diameter;
  };
  const a=measure(19),b=measure(29),c=measure(39);
  if(a===null||b===null||c===null||Math.max(a,b,c)-Math.min(a,b,c)>.55||b<=1||b>=44)return null;
  return Number(b.toFixed(2));
 }catch{return null;}
}
