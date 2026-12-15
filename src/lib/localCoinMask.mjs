// Dependency-free, non-generative coin segmentation. No network, no model, no provider.
export const LOCAL_COIN_VERSION='numispath-local-alpha-v1';
const median=a=>{a.sort((x,y)=>x-y);return a[Math.floor(a.length/2)];};
const dist=(r,g,b,base)=>Math.hypot(r-base[0],g-base[1],b-base[2]);
export function isolateCoin(rgba,w,h){
 const fail=reason=>({ok:false,reason});
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<64||h<64||w*h>1600000||rgba.length!==w*h*4)return fail('Unsupported photo dimensions.');
 const n=w*h, border=[];
 // Learn actual paper/cloth tone from all four borders, not the coin's metal.
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  if(x>2&&x<w-3&&y>2&&y<h-3)continue;
  const p=(y*w+x)*4;if(rgba[p+3]!==255)return fail('Use an opaque original photograph.');
  border.push([rgba[p],rgba[p+1],rgba[p+2]]);
 }
 const base=[0,1,2].map(c=>median(border.map(p=>p[c])));
 const spread=border.map(p=>dist(...p,base)).sort((a,b)=>a-b);
 const noise=spread[Math.floor(spread.length*.95)];
 if(noise>36)return fail('Background is too varied; try plain contrasting paper.');
 const threshold=Math.max(18,noise+12);
 const distance=new Float32Array(n);
 for(let i=0;i<n;i++){const p=i*4;distance[i]=dist(rgba[p],rgba[p+1],rgba[p+2],base);}
 function flood(t){
  const removed=new Uint8Array(n),queue=new Int32Array(n);let head=0,tail=0;
  function add(i){if(!removed[i]&&distance[i]<=t){removed[i]=1;queue[tail++]=i;}}
  for(let x=0;x<w;x++){add(x);add((h-1)*w+x);}
  for(let y=0;y<h;y++){add(y*w);add(y*w+w-1);}
  while(head<tail){const i=queue[head++],x=i%w;if(x>0)add(i-1);if(x<w-1)add(i+1);if(i>=w)add(i-w);if(i<n-w)add(i+w);}
  return {removed,count:n-tail};
 }
 const mask=flood(threshold),strict=flood(Math.max(10,threshold-5)),loose=flood(threshold+5);
 if(!mask.count||mask.count/n<.07||mask.count/n>.77||Math.abs(strict.count-loose.count)/mask.count>.07)return fail('Coin boundary is ambiguous; try more contrast and even lighting.');
 let left=w,top=h,right=-1,bottom=-1;
 for(let i=0;i<n;i++)if(!mask.removed[i]){const x=i%w,y=Math.floor(i/w);left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
 if(left<3||top<3||right>=w-3||bottom>=h-3)return fail('Coin or shadow reaches the frame edge; leave space around the coin.');
 const bw=right-left+1,bh=bottom-top+1;
 if(Math.min(bw,bh)/Math.max(bw,bh)<.48||mask.count/(bw*bh)<.45)return fail('Outline is not a single clear coin.');
 // Reject disconnected foreground (e.g. textured background or loose objects).
 const seen=new Uint8Array(n),queue=new Int32Array(n);let largest=0,components=0;
 for(let start=0;start<n;start++)if(!mask.removed[start]&&!seen[start]){
  let head=0,tail=1;seen[start]=1;queue[0]=start;
  const add=i=>{if(!mask.removed[i]&&!seen[i]){seen[i]=1;queue[tail++]=i;}};
  while(head<tail){const i=queue[head++],x=i%w;if(x>0)add(i-1);if(x<w-1)add(i+1);if(i>=w)add(i-w);if(i<n-w)add(i+w);}
  largest=Math.max(largest,tail);components++;
 }
 if(largest!==mask.count||components!==1)return fail('Background contains disconnected details; original retained.');
 // Require a visible contrast at the outer boundary. Never reconstruct a missing rim.
 let edges=0,strong=0;
 for(let i=0;i<n;i++)if(!mask.removed[i]){
  const x=i%w;if((x>0&&mask.removed[i-1])||(x<w-1&&mask.removed[i+1])||(i>=w&&mask.removed[i-w])||(i<n-w&&mask.removed[i+w])){edges++;if(distance[i]>=threshold+7)strong++;}
 }
 if(!edges||strong/edges<.65)return fail('The rim is not clearly separated from the background.');
 // Copy decoded pixels without sharpening, relighting, circular masking or interpolation.
 const side=Math.ceil(Math.max(bw,bh)/.84),dx=Math.floor((side-bw)/2),dy=Math.floor((side-bh)/2),pixels=new Uint8ClampedArray(side*side*4);
 for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
  const i=y*w+x;if(mask.removed[i])continue;const s=i*4,d=((dy+y-top)*side+dx+x-left)*4;pixels[d]=rgba[s];pixels[d+1]=rgba[s+1];pixels[d+2]=rgba[s+2];pixels[d+3]=rgba[s+3];
 }
 return {ok:true,pixels,width:side,height:side,bounds:{left,top,right,bottom},offset:{x:dx,y:dy}};
}
