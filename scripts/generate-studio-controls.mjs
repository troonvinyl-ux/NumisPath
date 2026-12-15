// Synthetic edge controls, generated independently of the production mask algorithm.
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
const out = new URL('../public/studio/samples/', import.meta.url);
mkdirSync(out,{recursive:true});
const n=320, circle=(x,y)=>(x-159)**2+(y-159)**2<=10000;
const clamp=v=>Math.max(0,Math.min(255,Math.round(v)));
const rgb=(r,g,b)=>[clamp(r),clamp(g),clamp(b)];
const noise=(x,y)=>{let h=Math.imul(x+1,374761393)^Math.imul(y+1,668265263);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295};
const red=()=>[255,0,0],black=()=>[0,0,0],grey=()=>[128,128,128];
const textured=(x,y)=>{const v=120+35*Math.sin(x*.12)*Math.cos(y*.09)+32*(noise(x,y)-.5);return rgb(v,v,v);};
const silver=(x,y)=>{const dx=x-159,dy=y-159,r=Math.hypot(dx,dy),a=Math.atan2(dy,dx);let v=146+.31*(-dx-dy)+26*Math.sin(r*.18)+11*Math.sin(dx*.24)*Math.sin(dy*.2)+22*(noise(x,y)-.5);
 if(r>=94)v+=38;if(r>83&&r<91)v+=23*Math.cos(a*38);if(r>69&&r<73)v-=38;if(r<62&&Math.abs(dy-16*Math.sin(dx*.043))<3)v+=48;
 return rgb(v+4,v+2,v-3);};
const texturedBackground=(x,y)=>{const v=80+48*Math.sin(x*.082+y*.034)+25*Math.cos(y*.11)+38*(noise(x,y)-.5);return rgb(v*.8+25,v*.75+19,v*.62+12);};
const irregular=(x,y)=>{const dx=x-151,dy=y-166,a=Math.atan2(dy,dx);const r=Math.hypot(dx,dy);return r<=91+12*Math.sin(a*3+.7)+8*Math.cos(a*5-.8)+5*Math.sin(a*9);};
const bronze=(x,y)=>{const v=82+34*Math.sin(x*.09)*Math.cos(y*.08)+22*Math.sin(Math.hypot(x-151,y-166)*.16)+35*(noise(x,y)-.5);return rgb(v+26,v+9,v-11);};
const square=(x,y)=>Math.abs(x-159)<=90&&Math.abs(y-159)<=90;
const hexagon=(x,y)=>Math.abs(y-159)<=Math.sqrt(3)*50&&Math.abs(x-159)+Math.abs(y-159)/Math.sqrt(3)<=100;
const data=[
 ['red-black-control',circle,black,red],
 ['control-square-red',square,black,red],
 ['control-hexagon-red',hexagon,black,red],
 ['control-grey-red',circle,grey,red],
 ['control-textured-grey-red',circle,textured,red],
 ['control-silver-red',circle,silver,red],
 ['control-silver-textured',circle,silver,texturedBackground],
 ['control-irregular-bronze-red',irregular,bronze,red],
 ['control-irregular-bronze-textured',irregular,bronze,texturedBackground],
];
function crc32(buffer){let c=0xffffffff;for(const x of buffer){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0}
function chunk(type,data){const tag=Buffer.from(type), content=Buffer.concat([tag,data]),head=Buffer.alloc(4),tail=Buffer.alloc(4);head.writeUInt32BE(data.length);tail.writeUInt32BE(crc32(content));return Buffer.concat([head,content,tail]);}
function png(w,h,channels,pixels){const hdr=Buffer.alloc(13);hdr.writeUInt32BE(w,0);hdr.writeUInt32BE(h,4);hdr[8]=8;hdr[9]=channels===3?2:6;const stride=w*channels,rows=Buffer.alloc((stride+1)*h);for(let y=0;y<h;y++)Buffer.from(pixels.subarray(y*stride,(y+1)*stride)).copy(rows,y*(stride+1)+1);
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',hdr),chunk('IDAT',deflateSync(rows,{level:9})),chunk('IEND',Buffer.alloc(0))]);}
const manifest=[];
for(const [id,contains,foreground,background] of data){
 const original=new Uint8Array(n*n*3);let left=n,top=n,right=-1,bottom=-1,count=0;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const inside=contains(x,y);original.set(inside?foreground(x,y):background(x,y),(y*n+x)*3);
  if(inside){count++;left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
 }
 const bw=right-left+1,bh=bottom-top+1,side=Math.ceil(Math.max(bw,bh)/.84),ox=Math.floor((side-bw)/2),oy=Math.floor((side-bh)/2),truth=new Uint8Array(side*side*4);
 for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++)if(contains(x,y)){const src=(y*n+x)*3,dst=((y-top+oy)*side+x-left+ox)*4;truth.set([...original.subarray(src,src+3),255],dst);}
 // Preserve the original Test 00 input, first introduced in its own commit.
 if(id!=='red-black-control')writeFileSync(new URL(id+'.png',out),png(n,n,3,original));
 writeFileSync(new URL(id+'.expected.png',out),png(side,side,4,truth));
 manifest.push({id,count,width:side,height:side,bounds:{left,top,right,bottom}});
}
writeFileSync(new URL('control-manifest.json',out),JSON.stringify(manifest,null,2)+'\n');
console.log(manifest);
