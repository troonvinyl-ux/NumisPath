import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { isolateCoin } from '../../src/lib/localCoinMask.mjs';

test('black circle on red square: actual PNG fixture has exact foreground and zero leaks',()=>{
 const bytes=readFileSync(new URL('../../public/studio/samples/red-black-control.png',import.meta.url));
 assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 let pos=8,w,h,parts=[];
 while(pos+12<=bytes.length){
  const len=bytes.readUInt32BE(pos),tag=bytes.toString('ascii',pos+4,pos+8),body=bytes.subarray(pos+8,pos+8+len);
  if(tag==='IHDR'){w=body.readUInt32BE(0);h=body.readUInt32BE(4);assert.equal(body[8],8);assert.equal(body[9],2);assert.equal(body[12],0);}
  if(tag==='IDAT')parts.push(body);pos+=12+len;
 }
 assert.equal(w,320);assert.equal(h,320);
 const stream=inflateSync(Buffer.concat(parts)), stride=w*3,decoded=new Uint8Array(stride*h);
 const paeth=(a,b,c)=>{const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return pa<=pb&&pa<=pc?a:pb<=pc?b:c;};
 for(let y=0;y<h;y++){
  const filter=stream[y*(stride+1)];assert.ok(filter<=4);
  for(let x=0;x<stride;x++){
   const i=y*stride+x,a=x>=3?decoded[i-3]:0,b=y?decoded[i-stride]:0,c=y&&x>=3?decoded[i-stride-3]:0;
   const predictor=[0,a,b,Math.floor((a+b)/2),paeth(a,b,c)][filter];
   decoded[i]=(stream[y*(stride+1)+1+x]+predictor)&255;
  }
 }
 const rgba=new Uint8ClampedArray(w*h*4);let expected=0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x,inside=(x-159)**2+(y-159)**2<=10000;expected+=Number(inside);
  assert.equal(decoded[3*i],inside?0:255);assert.equal(decoded[3*i+1],0);assert.equal(decoded[3*i+2],0);
  rgba.set([decoded[3*i],0,0,255],4*i);
 }
 assert.equal(expected,31417);
 const result=isolateCoin(rgba,w,h);
 assert.equal(result.ok,true,result.reason);assert.deepEqual(result.bounds,{left:59,top:59,right:259,bottom:259});
 let kept=0;
 for(let y=0;y<result.height;y++)for(let x=0;x<result.width;x++){
  const sx=x-result.offset.x+result.bounds.left,sy=y-result.offset.y+result.bounds.top;
  const expected=(sx-159)**2+(sy-159)**2<=10000;
  const pixel=result.pixels.subarray(4*(y*result.width+x),4*(y*result.width+x)+4);
  assert.deepEqual([...pixel],[0,0,0,expected?255:0]);kept+=pixel[3]===255?1:0;
 }
 assert.equal(kept,31417);
});
