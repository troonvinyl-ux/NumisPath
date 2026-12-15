// Dependency-free, non-generative coin segmentation. No provider or network.
export const LOCAL_COIN_VERSION='numispath-local-alpha-v3.1';
const median=a=>{a.sort((x,y)=>x-y);return a[Math.floor(a.length/2)];};
const dist=(r,g,b,base)=>Math.hypot(r-base[0],g-base[1],b-base[2]);
export function isolateCoin(rgba,w,h){
 const fail=reason=>({ok:false,reason});
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<64||h<64||w*h>2100000||rgba.length!==w*h*4)return fail('Unsupported photo dimensions.');
 const n=w*h,border=[];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  if(x>2&&x<w-3&&y>2&&y<h-3)continue;
  const p=(y*w+x)*4;if(rgba[p+3]!==255)return fail('Use an opaque original photograph.');
  border.push([rgba[p],rgba[p+1],rgba[p+2]]);
 }
 // Saturated paper may vary in brightness while its chromaticity remains consistent.
 const normalized=(r,g,b)=>{const sum=Math.max(1,r+g+b);return [255*r/sum,255*g/sum,255*b/sum];};
 const rgbBase=[0,1,2].map(c=>median(border.map(p=>p[c])));
 const chroma=Math.max(...rgbBase)-Math.min(...rgbBase)>50;
 if(chroma)for(let j=0;j<border.length;j++)border[j]=normalized(...border[j]);
 const base=[0,1,2].map(c=>median(border.map(p=>p[c])));
 const spread=border.map(p=>dist(...p,base)).sort((a,b)=>a-b),noise=spread[Math.floor(spread.length*.95)];
 if(noise>36)return fail('Background is too varied; try plain contrasting paper.');
 const distance=new Float32Array(n),queue=new Int32Array(n);
 for(let i=0;i<n;i++){const p=i*4;if(rgba[p+3]!==255)return fail('Use an opaque original photograph.');distance[i]=chroma?dist(...normalized(rgba[p],rgba[p+1],rgba[p+2]),base):dist(rgba[p],rgba[p+1],rgba[p+2],base);}
 // Flood only from the exterior: interior patina resembling the backdrop is preserved.
 function foreground(t){
  const removed=new Uint8Array(n);let head=0,tail=0;
  function add(i){if(!removed[i]&&distance[i]<=t){removed[i]=1;queue[tail++]=i;}}
  for(let x=0;x<w;x++){add(x);add((h-1)*w+x);}
  for(let y=0;y<h;y++){add(y*w);add(y*w+w-1);}
  while(head<tail){const i=queue[head++],x=i%w;if(x>0)add(i-1);if(x<w-1)add(i+1);if(i>=w)add(i-w);if(i<n-w)add(i+w);}
  // Label remaining objects. Ignore only tiny isolated specks, never a second substantial object.
  const labels=new Int32Array(n),sizes=[0];let largest=0,label=0;
  for(let start=0;start<n;start++)if(!removed[start]&&!labels[start]){
   label++;head=0;tail=1;labels[start]=label;queue[0]=start;
   const push=i=>{if(!removed[i]&&!labels[i]){labels[i]=label;queue[tail++]=i;}};
   while(head<tail){const i=queue[head++],x=i%w;if(x>0)push(i-1);if(x<w-1)push(i+1);if(i>=w)push(i-w);if(i<n-w)push(i+w);}
   sizes.push(tail);if(tail>sizes[largest])largest=label;
  }
  const count=sizes[largest];let dust=0;
  if(count/n<.07||count/n>.77)return fail('Coin boundary is ambiguous; try more contrast and even lighting.');
  for(let j=1;j<sizes.length;j++)if(j!==largest){if(sizes[j]>Math.max(4,count*.002))return fail('More than one substantial object is visible.');dust+=sizes[j];}
  // Saturated paper can decode differently in browser colour-managed canvases.
  // Allow up to 1% aggregate tiny specks, still rejecting every substantial component.
  if(dust>Math.max(4,count*(chroma?.01:.005)))return fail('Background contains too much disconnected texture.');
  let left=w,top=h,right=-1,bottom=-1;
  for(let i=0;i<n;i++){if(labels[i]===largest){removed[i]=0;const x=i%w,y=Math.floor(i/w);left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}else removed[i]=1;}
  // A close but complete rim is permitted; a rim touching the actual frame is not.
  if(left<1||top<1||right>=w-1||bottom>=h-1)return fail('Coin touches the frame edge; retake with the entire rim visible.');
  const bw=right-left+1,bh=bottom-top+1;
  if(Math.min(bw,bh)/Math.max(bw,bh)<.48||count/(bw*bh)<.45)return fail('Outline is not a single clear coin.');
  return {ok:true,removed,count,left,top,right,bottom,bw,bh};
 }
 const stable=(a,b)=>{if(!a.ok||!b.ok)return false;let diff=0;for(let i=0;i<n;i++)if(a.removed[i]!==b.removed[i])diff++;return diff/Math.min(a.count,b.count)<=.07;};
 const isEdge=(m,i)=>{const x=i%w;return !m.removed[i]&&((x>0&&m.removed[i-1])||(x<w-1&&m.removed[i+1])||(i>=w&&m.removed[i-w])||(i<n-w&&m.removed[i+w]));};
 function validated(t,delta,edgeCheck){
  const m=foreground(t);if(!m.ok)return m;
  if(!stable(m,foreground(Math.max(3,t-delta)))||!stable(m,foreground(t+delta)))return fail('Coin boundary changes with the background threshold.');
  let edges=0,strong=0;
  for(let i=0;i<n;i++)if(isEdge(m,i)){edges++;if(edgeCheck(i,t))strong++;}
  if(!edges||strong/edges<.65)return fail('The rim is not clearly separated from the background.');
  return m;
 }
 let m=validated(chroma?Math.max(20,noise+15):Math.max(18,noise+12),chroma?3:5,(i,t)=>{if(!chroma)return distance[i]>=t+7;const x=i%w,y=Math.floor(i/w);let lo=Infinity,hi=-Infinity;for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){if(x+dx<0||x+dx>=w||y+dy<0||y+dy>=h)continue;const v=distance[i+dy*w+dx];lo=Math.min(lo,v);hi=Math.max(hi,v);}return hi-lo>=12;});
 if(!m.ok){
  // Secondary detector for toned coins: lower adaptive colour thresholds are
  // accepted only when a stable, connected outline has strong local Sobel support.
  // Interior lettering/texture alone cannot qualify: measure only the candidate outer rim.
  const luminance=new Float32Array(n),gradient=new Float32Array(n),samples=[];
  for(let i=0;i<n;i++){const p=i*4;luminance[i]=.2126*rgba[p]+.7152*rgba[p+1]+.0722*rgba[p+2];}
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
   const i=y*w+x,a=luminance[i-w-1],b=luminance[i-w],c=luminance[i-w+1],d=luminance[i-1],f=luminance[i+1],g=luminance[i+w-1],j=luminance[i+w],k=luminance[i+w+1];
   gradient[i]=Math.hypot(c+2*f+k-a-2*d-g,g+2*j+k-a-2*b-c)/4;
   if(x<=2||x>=w-3||y<=2||y>=h-3)samples.push(gradient[i]);
  }
  samples.sort((a,b)=>a-b);
  const minimum=Math.max(11.5,(samples[Math.floor(samples.length*.95)]||0)*2+4);
  const edge=i=>gradient[i]>=minimum;
  m=validated(Math.max(7,noise+5),2,edge);
  if(!m.ok)return m;
 }
 const {left,top,right,bottom,bw,bh}=m;
 const side=Math.ceil(Math.max(bw,bh)/.84),dx=Math.floor((side-bw)/2),dy=Math.floor((side-bh)/2),pixels=new Uint8ClampedArray(side*side*4);
 for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
  const i=y*w+x;if(m.removed[i])continue;const s=i*4,d=((dy+y-top)*side+dx+x-left)*4;
  pixels[d]=rgba[s];pixels[d+1]=rgba[s+1];pixels[d+2]=rgba[s+2];pixels[d+3]=rgba[s+3];
 }
 return {ok:true,pixels,width:side,height:side,bounds:{left,top,right,bottom},offset:{x:dx,y:dy}};
}
